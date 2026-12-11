import crypto from 'node:crypto';
import type {
  AnalysisJobChunkInfo,
  AnalysisJobStatus,
  LessonTopic,
  LspTraceMessage,
} from '../types/lean.ts';
import {
  analyzeLeanChunk,
  buildInitialLineAnnotations,
  filterProofLines,
  planDeclarationChunks,
  type PlannedChunk,
} from './analyzePipeline.ts';
import {
  createAnalyzingLessonShell,
  getLessonByHash,
  getLessonById,
  sha256,
  updateLessonAnnotationsBatch,
  updateLessonStatus,
} from './db.ts';
import { UpstreamAiError } from './geminiClient.ts';
import { leanLspWorker, type LspExtractedLine } from './leanLspWorker.ts';

interface InternalAnalysisJob {
  jobId: string;
  status: AnalysisJobStatus['status'];
  cached: boolean;
  lessonId: number;
  title: string;
  topic: LessonTopic;
  difficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao';
  sha256: string;
  allLines: string[];
  filteredOutLines: number;
  totalActiveLines: number;
  completedActiveLines: number;
  declarationIndexText: string;
  plannedChunks: PlannedChunk[];
  chunkStates: AnalysisJobChunkInfo[];
  lspTrace: LspTraceMessage[];
  currentLabel: string;
  startedAt: number;
  finishedAt: number | null;
  error?: string;
}

const jobs = new Map<string, InternalAnalysisJob>();
const MAX_CONCURRENT_JOBS = 3;
const MAX_STORED_JOBS = 40;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pruneOldJobs() {
  if (jobs.size <= MAX_STORED_JOBS) return;
  for (const [id, job] of jobs.entries()) {
    if (job.status !== 'running' && job.status !== 'queued') {
      jobs.delete(id);
      if (jobs.size <= MAX_STORED_JOBS) break;
    }
  }
}

function countActiveJobs(): number {
  let count = 0;
  for (const job of jobs.values()) {
    if (job.status === 'running' || job.status === 'queued') count++;
  }
  return count;
}

function serializeJob(job: InternalAnalysisJob, includeLesson: boolean): AnalysisJobStatus {
  const completedChunks = job.chunkStates.filter((c) => c.status === 'done').length;
  const failedChunks = job.chunkStates.filter((c) => c.status === 'failed').length;
  const totalChunks = job.chunkStates.length;

  const percent =
    job.status === 'completed'
      ? 100
      : totalChunks === 0
        ? 100
        : Math.min(99, Math.round((completedChunks / totalChunks) * 100));

  const lesson = includeLesson ? (getLessonById(job.lessonId) ?? undefined) : undefined;
  const savedLines = lesson ? lesson.line_annotations.length : job.allLines.length;

  return {
    job_id: job.jobId,
    status: job.status,
    cached: job.cached,
    lesson_id: job.lessonId,
    title: job.title,
    sha256: job.sha256,
    total_lines: job.allLines.length,
    saved_lines: savedLines,
    filtered_out_lines: job.filteredOutLines,
    total_active_lines: job.totalActiveLines,
    completed_active_lines: job.completedActiveLines,
    total_chunks: totalChunks,
    completed_chunks: completedChunks,
    failed_chunks: failedChunks,
    percent,
    current_label: job.currentLabel,
    duration_ms: (job.finishedAt ?? Date.now()) - job.startedAt,
    chunks: job.chunkStates.map((c) => ({ ...c })),
    lsp_trace: job.lspTrace.slice(-40),
    error: job.error,
    lesson,
  };
}

async function processJobChunks(job: InternalAnalysisJob, chunkIndicesToRun: number[]) {
  job.status = 'running';
  job.error = undefined;

  let lspByLine: Map<number, LspExtractedLine> | undefined;

  if (leanLspWorker.isAvailable()) {
    try {
      const targetActiveLines = chunkIndicesToRun.flatMap(
        (idx) => job.plannedChunks[idx]?.active_lines ?? []
      );
      const lspResult = await leanLspWorker.analyzeFile(
        job.allLines.join('\n'),
        `Lesson_${job.sha256.slice(0, 8)}.lean`,
        targetActiveLines
      );
      if (lspResult) {
        lspByLine = new Map(lspResult.lines.map((l) => [l.line_num, l]));
        job.lspTrace.push(...lspResult.trace);
      }
    } catch (err) {
      job.lspTrace.push({
        direction: 'pipeline',
        method: 'leanLsp/fallback',
        summary: `Lean LSP Worker không khả dụng (${err instanceof Error ? err.message : 'timeout'}), dùng phân tích ngữ nghĩa theo từng định lý.`,
        payload: {},
      });
    }
  }

  // Adaptive concurrency: start with 2 chunks at once, automatically throttle to 1 if 429/503 occurs
  let concurrency = chunkIndicesToRun.length > 1 ? 2 : 1;
  let cursor = 0;

  while (cursor < chunkIndicesToRun.length) {
    const waveIndices = chunkIndicesToRun.slice(cursor, cursor + concurrency);
    cursor += waveIndices.length;

    let hitRateLimitInWave = false;

    await Promise.all(
      waveIndices.map(async (chunkIdx) => {
        const planned = job.plannedChunks[chunkIdx];
        const state = job.chunkStates[chunkIdx];
        if (!planned || !state) return;

        state.status = 'running';
        state.error = undefined;
        job.currentLabel = `Đang phân tích ${planned.label} (dòng ${planned.line_start}–${planned.line_end})`;

        try {
          const chunkAnnotations = await analyzeLeanChunk({
            title: job.title,
            topic: job.topic,
            allLines: job.allLines,
            chunk: planned,
            declarationIndexText: job.declarationIndexText,
            lspByLine,
          });

          // Persist incrementally into SQLite immediately (never mutates code_text!)
          updateLessonAnnotationsBatch(job.lessonId, chunkAnnotations);

          state.status = 'done';
          job.completedActiveLines += planned.active_lines.length;
          job.lspTrace.push({
            direction: 'lean→client',
            method: `chunk/${chunkIdx + 1}`,
            summary: `Hoàn tất & lưu SQLite: ${planned.label} (${planned.active_lines.length} dòng lệnh, dòng ${planned.line_start}–${planned.line_end}).`,
            payload: {
              chunk_index: chunkIdx,
              line_start: planned.line_start,
              line_end: planned.line_end,
            },
          });
        } catch (err) {
          state.status = 'failed';
          const msg =
            err instanceof Error ? err.message : 'Lỗi không xác định khi phân tích phân đoạn.';
          state.error = msg;

          if (err instanceof UpstreamAiError && (err.statusCode === 429 || err.statusCode === 503)) {
            hitRateLimitInWave = true;
          }

          job.lspTrace.push({
            direction: 'pipeline',
            method: `chunk/${chunkIdx + 1}/error`,
            summary: `Tạm dừng ở ${planned.label}: ${msg}`,
            payload: { chunk_index: chunkIdx },
          });
        }
      })
    );

    if (hitRateLimitInWave && cursor < chunkIndicesToRun.length) {
      concurrency = 1;
      job.currentLabel = 'Máy chủ AI đang bận — tự động giảm tốc để tránh giới hạn tần suất...';
      await sleep(1800);
    }
  }

  const failedCount = job.chunkStates.filter((c) => c.status === 'failed').length;
  const doneCount = job.chunkStates.filter((c) => c.status === 'done').length;

  job.finishedAt = Date.now();

  if (failedCount === 0) {
    updateLessonStatus(job.lessonId, 'ready');
    job.status = 'completed';
    job.currentLabel = `Hoàn tất toàn vẹn ${job.allLines.length}/${job.allLines.length} dòng mã nguồn.`;
    job.lspTrace.push({
      direction: 'pipeline',
      method: 'sqlite/commit',
      summary: `Đã lưu toàn vẹn bài học #${job.lessonId} (${job.allLines.length} dòng nguyên vẹn, ${job.totalActiveLines} dòng giải phẫu) vào SQLite.`,
      payload: { lesson_id: job.lessonId, total_lines: job.allLines.length },
    });
  } else if (doneCount > 0) {
    updateLessonStatus(job.lessonId, 'partial');
    job.status = 'partial';
    job.currentLabel = `Đã lưu toàn bộ ${job.allLines.length} dòng mã; hoàn tất ${doneCount}/${job.chunkStates.length} phân đoạn (${failedCount} phân đoạn cần chạy tiếp).`;
    job.error = `Có ${failedCount} phân đoạn tạm thời gặp lỗi kết nối AI. Toàn bộ mã nguồn gốc đã được lưu nguyên vẹn — bạn có thể bấm "Chạy tiếp phân đoạn lỗi" mà không phải phân tích lại từ đầu.`;
  } else {
    updateLessonStatus(job.lessonId, 'partial');
    job.status = 'failed';
    job.currentLabel = 'Chưa thể phân tích các phân đoạn do dịch vụ AI tạm bận.';
    job.error =
      job.chunkStates.find((c) => c.error)?.error ??
      'Không thể kết nối tới dịch vụ AI lúc này. Toàn bộ mã nguồn gốc vẫn được giữ nguyên vẹn — vui lòng bấm Thử lại.';
  }
}

export function startAnalysisJob(input: {
  title: string;
  topic: LessonTopic;
  difficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao';
  raw_code: string;
}): AnalysisJobStatus {
  pruneOldJobs();

  // Lossless normalization: only unify CRLF -> LF; preserve EVERY single line verbatim
  const normalizedCode = input.raw_code.replace(/\r\n/g, '\n');
  const codeHash = sha256(normalizedCode);
  const allLines = normalizedCode.split('\n');
  const { activeLineNums, skippedLineNums } = filterProofLines(normalizedCode);

  // Check SHA-256 cache for a completed lesson
  const cachedLesson = getLessonByHash(codeHash);
  if (cachedLesson && cachedLesson.status === 'ready') {
    const jobId = crypto.randomUUID();
    const cachedJob: InternalAnalysisJob = {
      jobId,
      status: 'completed',
      cached: true,
      lessonId: cachedLesson.id,
      title: cachedLesson.title,
      topic: cachedLesson.topic,
      difficulty: cachedLesson.difficulty,
      sha256: codeHash,
      allLines: cachedLesson.raw_code.split('\n'),
      filteredOutLines: skippedLineNums.length,
      totalActiveLines: activeLineNums.length,
      completedActiveLines: activeLineNums.length,
      declarationIndexText: '',
      plannedChunks: [],
      chunkStates: [],
      lspTrace: [
        {
          direction: 'pipeline',
          method: 'sqlite/cacheHit',
          summary: `Trùng khớp mã băm SHA-256 (${codeHash.slice(0, 12)}…) — trả về nguyên vẹn ${cachedLesson.line_annotations.length} dòng từ cache SQLite.`,
          payload: { code_hash: codeHash, lesson_id: cachedLesson.id },
        },
      ],
      currentLabel: 'Khớp cache SHA-256 — sẵn sàng mở ngay.',
      startedAt: Date.now(),
      finishedAt: Date.now(),
    };
    jobs.set(jobId, cachedJob);
    return serializeJob(cachedJob, true);
  }

  if (countActiveJobs() >= MAX_CONCURRENT_JOBS) {
    throw new UpstreamAiError(
      'Hệ thống đang xử lý đồng thời nhiều file dài. Vui lòng đợi vài giây cho tiến trình hiện tại hoàn tất.',
      429
    );
  }

  // Immediately persist 100% of raw_code and all 1..N lines into SQLite BEFORE any LLM call starts
  const initialAnnotations = buildInitialLineAnnotations(allLines, activeLineNums);
  const shellLesson = createAnalyzingLessonShell({
    title: input.title,
    topic: input.topic,
    difficulty: input.difficulty,
    raw_code: normalizedCode,
    code_hash: codeHash,
    initial_annotations: initialAnnotations,
  });

  const { chunks, declarationIndexText } = planDeclarationChunks(allLines, activeLineNums, 12);
  const chunkStates: AnalysisJobChunkInfo[] = chunks.map((c) => ({
    index: c.index,
    label: c.label,
    line_start: c.line_start,
    line_end: c.line_end,
    active_lines: c.active_lines,
    status: 'pending',
  }));

  const jobId = crypto.randomUUID();
  const job: InternalAnalysisJob = {
    jobId,
    status: chunks.length === 0 ? 'completed' : 'queued',
    cached: false,
    lessonId: shellLesson.id,
    title: shellLesson.title,
    topic: input.topic,
    difficulty: input.difficulty,
    sha256: codeHash,
    allLines,
    filteredOutLines: skippedLineNums.length,
    totalActiveLines: activeLineNums.length,
    completedActiveLines: 0,
    declarationIndexText,
    plannedChunks: chunks,
    chunkStates,
    lspTrace: [
      {
        direction: 'pipeline',
        method: 'sqlite/losslessShell',
        summary: `Đã khóa lưu nguyên vẹn ${allLines.length}/${allLines.length} dòng mã nguồn (SHA-256: ${codeHash.slice(0, 12)}…) vào bài học #${shellLesson.id}.`,
        payload: { lesson_id: shellLesson.id, total_lines: allLines.length },
      },
      {
        direction: 'pipeline',
        method: 'pipeline/declarationPlan',
        summary: `Lọc ${skippedLineNums.length} dòng chú thích/import, tách ${activeLineNums.length} dòng lệnh thành ${chunks.length} phân đoạn theo cấu trúc định lý.`,
        payload: {
          chunk_count: chunks.length,
          chunks: chunks.map((c) => ({
            label: c.label,
            lines: `${c.line_start}-${c.line_end}`,
            active: c.active_lines.length,
          })),
        },
      },
    ],
    currentLabel:
      chunks.length === 0
        ? `Đã lưu nguyên vẹn ${allLines.length} dòng mã nguồn.`
        : `Đang khởi chạy phân tích nền (${chunks.length} phân đoạn)...`,
    startedAt: Date.now(),
    finishedAt: chunks.length === 0 ? Date.now() : null,
  };

  jobs.set(jobId, job);

  if (chunks.length === 0) {
    updateLessonStatus(shellLesson.id, 'ready');
    return serializeJob(job, true);
  }

  // Fire-and-forget background worker (returns HTTP 202 immediately — never hits HTTP timeout!)
  const allIndices = chunks.map((_, idx) => idx);
  void processJobChunks(job, allIndices);

  return serializeJob(job, false);
}

export function getAnalysisJobStatus(jobId: string): AnalysisJobStatus | null {
  const job = jobs.get(jobId);
  if (!job) return null;
  const includeLesson =
    job.status === 'completed' || job.status === 'partial' || job.status === 'failed';
  return serializeJob(job, includeLesson);
}

export function retryFailedAnalysisChunks(jobId: string): AnalysisJobStatus | null {
  const job = jobs.get(jobId);
  if (!job) return null;
  if (job.status === 'running' || job.status === 'queued') {
    return serializeJob(job, false);
  }

  const failedIndices = job.chunkStates
    .filter((c) => c.status === 'failed' || c.status === 'pending')
    .map((c) => c.index);

  if (failedIndices.length === 0) {
    return serializeJob(job, true);
  }

  job.finishedAt = null;
  job.status = 'running';
  job.currentLabel = `Đang chạy lại ${failedIndices.length} phân đoạn chưa hoàn tất...`;
  void processJobChunks(job, failedIndices);

  return serializeJob(job, false);
}
