import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  getAnalysisJobStatus,
  retryFailedAnalysisChunks,
  startAnalysisJob,
} from './src/server/analysisJobManager.ts';
import { runAnalyzePipeline } from './src/server/analyzePipeline.ts';
import {
  DB_PATH,
  deleteCustomLesson,
  getDbStats,
  getLessonById,
  listGlossary,
  listLessons,
  restoreCustomLessonIfMissing,
} from './src/server/db.ts';
import { UpstreamAiError } from './src/server/geminiClient.ts';
import { generateLeanFromVietnameseProblem } from './src/server/generateLean.ts';
import { leanLspWorker } from './src/server/leanLspWorker.ts';
import {
  explainMathlibHitInVietnamese,
  searchMathlibOnline,
} from './src/server/mathlibLookup.ts';
import { translateLinesToTraditionalProof } from './src/server/translateProof.ts';
import type { HoverSymbolInfo, LessonTopic, LineAnnotation } from './src/types/lean.ts';

const PORT = Number(process.env.PORT) || 3000;
const MAX_LEAN_CODE_CHARS = 150_000;
const JOB_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;
const ALLOWED_TOPICS: ReadonlySet<string> = new Set<LessonTopic>([
  'Số học',
  'Tập hợp & Logic',
  'Bất đẳng thức',
]);
const ALLOWED_DIFFICULTIES: ReadonlySet<string> = new Set([
  'Cơ bản',
  'Trung bình',
  'Nâng cao',
]);

// Simple sliding-window rate limiter for AI endpoints (max 30 requests / minute / IP)
const analyzeRateMap = new Map<string, number[]>();
function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const recent = (analyzeRateMap.get(ip) ?? []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 30) {
    analyzeRateMap.set(ip, recent);
    return true;
  }
  recent.push(now);
  analyzeRateMap.set(ip, recent);
  return false;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // 1. GET /api/lessons — list lessons optionally filtered by topic
  app.get('/api/lessons', (req: Request, res: Response) => {
    try {
      const topicParam = typeof req.query.topic === 'string' ? req.query.topic.trim() : '';
      if (topicParam && !ALLOWED_TOPICS.has(topicParam)) {
        res.status(400).json({ error: 'Chủ đề không hợp lệ.' });
        return;
      }
      const lessons = listLessons(topicParam || undefined);
      res.json({ lessons });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể tải danh sách bài học.',
      });
    }
  });

  // 1b. POST /api/lessons/restore — re-hydrate user's saved custom lessons into SQLite if container storage reset
  app.post('/api/lessons/restore', (req: Request, res: Response) => {
    try {
      const body = req.body as { lessons?: unknown };
      if (!Array.isArray(body.lessons) || body.lessons.length === 0) {
        res.status(400).json({ error: 'Danh sách bài học cần khôi phục không hợp lệ.' });
        return;
      }

      const batch = body.lessons.slice(0, 50);
      let restoredCount = 0;

      for (const raw of batch) {
        if (!raw || typeof raw !== 'object') continue;
        const item = raw as Record<string, unknown>;
        const title = typeof item.title === 'string' ? item.title.trim().slice(0, 140) : '';
        const topic =
          typeof item.topic === 'string' && ALLOWED_TOPICS.has(item.topic.trim())
            ? (item.topic.trim() as LessonTopic)
            : 'Số học';
        const difficulty =
          typeof item.difficulty === 'string' && ALLOWED_DIFFICULTIES.has(item.difficulty.trim())
            ? (item.difficulty.trim() as 'Cơ bản' | 'Trung bình' | 'Nâng cao')
            : 'Trung bình';
        const rawCode =
          typeof item.raw_code === 'string' ? item.raw_code.replace(/\r\n/g, '\n') : '';

        if (!title || !rawCode.trim() || rawCode.length > MAX_LEAN_CODE_CHARS) continue;

        const rawAnns = Array.isArray(item.line_annotations) ? item.line_annotations : [];
        const codeLines = rawCode.split('\n');
        const annByNum = new Map<number, Record<string, unknown>>();
        for (const a of rawAnns) {
          if (a && typeof a === 'object') {
            const rec = a as Record<string, unknown>;
            const ln = Number(rec.line_num);
            if (Number.isInteger(ln) && ln >= 1 && ln <= codeLines.length) {
              annByNum.set(ln, rec);
            }
          }
        }

        const annotations: LineAnnotation[] = codeLines.map((codeText, idx) => {
          const lineNum = idx + 1;
          const rec = annByNum.get(lineNum);
          const hoverItems: HoverSymbolInfo[] = Array.isArray(rec?.hover_items)
            ? (rec.hover_items as HoverSymbolInfo[]).slice(0, 10)
            : [];
          return {
            line_num: lineNum,
            code_text: codeText,
            goal_before: typeof rec?.goal_before === 'string' ? rec.goal_before : null,
            goal_after: typeof rec?.goal_after === 'string' ? rec.goal_after : null,
            hover_items: hoverItems,
            vi_summary: typeof rec?.vi_summary === 'string' ? rec.vi_summary : '',
            vi_detail: typeof rec?.vi_detail === 'string' ? rec.vi_detail : '',
            has_state_change: Boolean(rec?.has_state_change),
          };
        });

        restoreCustomLessonIfMissing({
          title,
          topic,
          difficulty,
          raw_code: rawCode,
          annotations,
        });
        restoredCount += 1;
      }

      const lessons = listLessons();
      res.json({ restored: restoredCount, lessons });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể khôi phục bài học đã lưu.',
      });
    }
  });

  // 2. GET /api/lessons/:id — return raw_code + full line_annotations in 1 single call
  app.get('/api/lessons/:id', (req: Request, res: Response) => {
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID bài học không hợp lệ.' });
        return;
      }
      const lesson = getLessonById(id);
      if (!lesson) {
        res.status(404).json({ error: 'Không tìm thấy bài học.' });
        return;
      }
      res.json({ lesson });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể tải chi tiết bài học.',
      });
    }
  });

  // 2b. POST /api/lessons/:id/translate-proof — translate selected Lean 4 lines into traditional Vietnamese math prose
  app.post('/api/lessons/:id/translate-proof', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'local';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Bạn gửi yêu cầu diễn giải quá nhanh. Vui lòng thử lại sau 1 phút.',
      });
      return;
    }

    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID bài học không hợp lệ.' });
        return;
      }

      const lesson = getLessonById(id);
      if (!lesson) {
        res.status(404).json({ error: 'Không tìm thấy bài học.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const startLine = Number.parseInt(String(body.start_line), 10);
      const endLine = Number.parseInt(String(body.end_line), 10);
      const forceRefresh = body.force_refresh === true;
      const totalLines = lesson.line_annotations.length;

      if (
        !Number.isInteger(startLine) ||
        !Number.isInteger(endLine) ||
        startLine < 1 ||
        endLine < startLine ||
        endLine > totalLines
      ) {
        res.status(400).json({
          error: `Khoảng dòng không hợp lệ (phải nằm trong từ 1 đến ${totalLines}).`,
        });
        return;
      }

      const result = await translateLinesToTraditionalProof({
        lesson,
        startLine,
        endLine,
        forceRefresh,
      });

      res.json(result);
    } catch (err) {
      if (err instanceof UpstreamAiError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Không thể diễn giải đoạn mã thành bài làm toán.';
      res.status(500).json({ error: message });
    }
  });

  // 3. GET /api/glossary — load entire static Vietnamese Lean 4 glossary once on startup
  app.get('/api/glossary', (_req: Request, res: Response) => {
    try {
      const glossary = listGlossary();
      res.json({ glossary });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể tải từ điển Lean 4.',
      });
    }
  });

  // 3b. GET /api/mathlib/search — live search against official Lean 4 / Mathlib4 Loogle index
  app.get('/api/mathlib/search', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'local';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Bạn tra cứu quá nhanh. Vui lòng thử lại sau 1 phút.',
      });
      return;
    }

    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!q || q.length > 160) {
        res.status(400).json({
          error: 'Từ khóa tra cứu Mathlib4 phải có độ dài từ 1 đến 160 ký tự.',
        });
        return;
      }

      const result = await searchMathlibOnline(q);
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Không thể kết nối tới kho tra cứu chuẩn Mathlib4 (Loogle).';
      res.status(502).json({ error: message });
    }
  });

  // 3c. POST /api/mathlib/explain — translate an official Mathlib4 declaration into Vietnamese
  app.post('/api/mathlib/explain', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'local';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Bạn gửi yêu cầu dịch quá nhanh. Vui lòng thử lại sau 1 phút.',
      });
      return;
    }

    try {
      const body = req.body as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const moduleName = typeof body.module === 'string' ? body.module.trim() : '';
      const typeSig = typeof body.type === 'string' ? body.type.trim() : '';
      const doc = typeof body.doc === 'string' ? body.doc.trim().slice(0, 2000) : null;

      if (!name || name.length > 200 || !moduleName || moduleName.length > 200) {
        res.status(400).json({ error: 'Thông tin khai báo Mathlib4 không hợp lệ.' });
        return;
      }

      const explanation = await explainMathlibHitInVietnamese({
        name,
        module: moduleName,
        type: typeSig.slice(0, 1200),
        doc,
      });
      res.json(explanation);
    } catch (err) {
      if (err instanceof UpstreamAiError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Không thể dịch giải thích định lý Mathlib4 sang tiếng Việt.';
      res.status(500).json({ error: message });
    }
  });

  // 4. GET /api/stats — real SQLite counts and LSP worker status for architecture inspector
  app.get('/api/stats', (_req: Request, res: Response) => {
    try {
      const counts = getDbStats();
      res.json({
        ...counts,
        lean_binary_available: leanLspWorker.isAvailable(),
        db_path: path.basename(DB_PATH),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể đọc thống kê hệ thống.',
      });
    }
  });

  // 4b. POST /api/admin/generate-lean — synthesize Lean 4 proof from a Vietnamese math problem statement
  app.post('/api/admin/generate-lean', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'local';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau 1 phút.',
      });
      return;
    }

    try {
      const body = req.body as Record<string, unknown>;
      const problemText =
        typeof body.problem_text === 'string' ? body.problem_text.trim() : '';
      const rawHint =
        typeof body.topic_hint === 'string' ? body.topic_hint.trim() : '';
      const topicHint = ALLOWED_TOPICS.has(rawHint)
        ? (rawHint as LessonTopic)
        : undefined;

      if (problemText.length < 8 || problemText.length > 2_000) {
        res.status(400).json({
          error: 'Đề bài toán tiếng Việt phải có độ dài từ 8 đến 2.000 ký tự.',
        });
        return;
      }

      const generated = await generateLeanFromVietnameseProblem({
        problemText,
        topicHint,
      });

      res.json(generated);
    } catch (err) {
      if (err instanceof UpstreamAiError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Không thể phân tích đề bài và sinh mã Lean 4.';
      res.status(500).json({ error: message });
    }
  });

  // 5a. POST /api/admin/analyze/jobs — start lossless async background analysis job (supports very long Lean 4 files)
  app.post('/api/admin/analyze/jobs', (req: Request, res: Response) => {
    const clientIp = req.ip || 'local';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Bạn gửi yêu cầu phân tích quá nhanh. Vui lòng thử lại sau 1 phút.',
      });
      return;
    }

    try {
      const body = req.body as Record<string, unknown>;
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const topic = typeof body.topic === 'string' ? body.topic.trim() : 'Số học';
      const difficulty =
        typeof body.difficulty === 'string' && ALLOWED_DIFFICULTIES.has(body.difficulty)
          ? (body.difficulty as 'Cơ bản' | 'Trung bình' | 'Nâng cao')
          : 'Cơ bản';
      const rawCode = typeof body.raw_code === 'string' ? body.raw_code : '';

      if (!title || title.length > 140) {
        res.status(400).json({ error: 'Tiêu đề bài học phải từ 1 đến 140 ký tự.' });
        return;
      }
      if (!ALLOWED_TOPICS.has(topic)) {
        res.status(400).json({
          error: 'Chủ đề phải là một trong: Số học, Tập hợp & Logic, Bất đẳng thức.',
        });
        return;
      }
      if (!rawCode.trim() || rawCode.length > MAX_LEAN_CODE_CHARS) {
        res.status(400).json({
          error: `Mã nguồn Lean 4 không được để trống và tối đa ${MAX_LEAN_CODE_CHARS.toLocaleString('vi-VN')} ký tự.`,
        });
        return;
      }

      const job = startAnalysisJob({
        title,
        topic: topic as LessonTopic,
        difficulty,
        raw_code: rawCode,
      });

      res.status(job.status === 'completed' ? 200 : 202).json(job);
    } catch (err) {
      if (err instanceof UpstreamAiError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Không thể khởi chạy tiến trình phân tích nền.';
      res.status(500).json({ error: message });
    }
  });

  // 5b. GET /api/admin/analyze/jobs/:jobId — poll real-time progress and lossless status
  app.get('/api/admin/analyze/jobs/:jobId', (req: Request, res: Response) => {
    const jobId = String(req.params.jobId ?? '').trim();
    if (!JOB_ID_RE.test(jobId)) {
      res.status(400).json({ error: 'Mã tiến trình phân tích không hợp lệ.' });
      return;
    }

    const job = getAnalysisJobStatus(jobId);
    if (!job) {
      res.status(404).json({
        error: 'Không tìm thấy tiến trình phân tích (máy chủ có thể vừa khởi động lại).',
      });
      return;
    }
    res.json(job);
  });

  // 5c. POST /api/admin/analyze/jobs/:jobId/retry — resume only failed/pending chunks without re-doing completed ones
  app.post('/api/admin/analyze/jobs/:jobId/retry', (req: Request, res: Response) => {
    const jobId = String(req.params.jobId ?? '').trim();
    if (!JOB_ID_RE.test(jobId)) {
      res.status(400).json({ error: 'Mã tiến trình phân tích không hợp lệ.' });
      return;
    }

    const job = retryFailedAnalysisChunks(jobId);
    if (!job) {
      res.status(404).json({ error: 'Không tìm thấy tiến trình để chạy tiếp.' });
      return;
    }
    res.status(202).json(job);
  });

  // 5. POST /api/admin/analyze — teacher/admin synchronous pipeline endpoint
  app.post('/api/admin/analyze', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'local';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Bạn gửi yêu cầu phân tích quá nhanh. Vui lòng thử lại sau 1 phút.',
      });
      return;
    }

    try {
      const body = req.body as Record<string, unknown>;
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const topic = typeof body.topic === 'string' ? body.topic.trim() : 'Số học';
      const difficulty =
        typeof body.difficulty === 'string' && ALLOWED_DIFFICULTIES.has(body.difficulty)
          ? (body.difficulty as 'Cơ bản' | 'Trung bình' | 'Nâng cao')
          : 'Cơ bản';
      const rawCode = typeof body.raw_code === 'string' ? body.raw_code : '';

      if (!title || title.length > 140) {
        res.status(400).json({ error: 'Tiêu đề bài học phải từ 1 đến 140 ký tự.' });
        return;
      }
      if (!ALLOWED_TOPICS.has(topic)) {
        res.status(400).json({
          error: 'Chủ đề phải là một trong: Số học, Tập hợp & Logic, Bất đẳng thức.',
        });
        return;
      }
      if (!rawCode.trim() || rawCode.length > MAX_LEAN_CODE_CHARS) {
        res.status(400).json({
          error: `Mã nguồn Lean 4 không được để trống và tối đa ${MAX_LEAN_CODE_CHARS.toLocaleString('vi-VN')} ký tự.`,
        });
        return;
      }

      const result = await runAnalyzePipeline({
        title,
        topic: topic as LessonTopic,
        difficulty,
        raw_code: rawCode,
      });

      res.json(result);
    } catch (err) {
      if (err instanceof UpstreamAiError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      const message = err instanceof Error ? err.message : 'Lỗi không xác định trong pipeline phân tích.';
      res.status(500).json({ error: message });
    }
  });

  // 6. DELETE /api/admin/lessons/:id — remove user-analyzed custom lesson
  app.delete('/api/admin/lessons/:id', (req: Request, res: Response) => {
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID bài học không hợp lệ.' });
        return;
      }
      const deleted = deleteCustomLesson(id);
      if (!deleted) {
        res.status(404).json({
          error: 'Chỉ có thể xóa các bài học do giáo viên nạp thêm (không xóa bài mẫu gốc).',
        });
        return;
      }
      res.json({ deleted: true, id });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể xóa bài học.',
      });
    }
  });

  // Ensure unknown /api/* routes and Express middleware errors always return JSON (never HTML)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Không tìm thấy endpoint API yêu cầu.' });
  });
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? ((err as { status: number }).status)
        : 500;
    const message =
      status === 400
        ? 'Dữ liệu gửi lên không đúng định dạng JSON.'
        : status === 413
          ? 'Nội dung file .lean gửi lên vượt quá giới hạn dung lượng cho phép.'
          : err instanceof Error
            ? err.message
            : 'Lỗi máy chủ khi xử lý yêu cầu API.';
    res.status(status).json({ error: message });
  });

  // Mount Vite middleware in dev, or serve dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lean4Vi server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Lean4Vi server:', err);
  process.exit(1);
});
