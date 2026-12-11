import { Type } from '@google/genai';
import type {
  AnalyzeResponse,
  HoverSymbolInfo,
  LessonTopic,
  LineAnnotation,
  LspTraceMessage,
} from '../types/lean.ts';
import { getLessonByHash, saveAnalyzedLesson, sha256 } from './db.ts';
import { generateStructuredJson } from './geminiClient.ts';
import { leanLspWorker, type LspExtractedLine } from './leanLspWorker.ts';

const DECLARATION_HEADER_RE =
  /^(?:(?:private|protected|public|noncomputable|unsafe|partial|meta)\s+)*(theorem|lemma|def|example|structure|inductive|class|instance|abbrev|axiom)\b(?:\s+([A-Za-z0-9_.']+))?/;

const IMPORT_OR_META_RE =
  /^(?:(?:public|private|protected|meta)\s+)?(?:module|import|open|namespace|end|variable|universe|section|set_option|attribute|#check|#eval)\b/;

/**
 * Rule-based filter with proper nested Lean 4 block comment depth tracking (`/- ... -/`).
 * Never alters or drops raw_code lines — only decides which line numbers need LLM annotation.
 */
export function filterProofLines(rawCode: string): {
  activeLineNums: number[];
  skippedLineNums: number[];
} {
  const lines = rawCode.split('\n');
  const activeLineNums: number[] = [];
  const skippedLineNums: number[] = [];
  let blockCommentDepth = 0;

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Walk characters to accurately strip block comments (including nested `/- /- -/ -/`) and `--` line comments
    let codeOutsideComments = '';
    let idx = 0;
    let inString = false;
    while (idx < rawLine.length) {
      const ch = rawLine[idx];
      const next = rawLine[idx + 1] ?? '';

      if (blockCommentDepth === 0 && ch === '"') {
        inString = !inString;
        codeOutsideComments += ch;
        idx += 1;
        continue;
      }

      if (!inString) {
        if (ch === '/' && next === '-') {
          blockCommentDepth += 1;
          idx += 2;
          continue;
        }
        if (blockCommentDepth > 0 && ch === '-' && next === '/') {
          blockCommentDepth = Math.max(0, blockCommentDepth - 1);
          idx += 2;
          continue;
        }
        if (blockCommentDepth === 0 && ch === '-' && next === '-') {
          break; // Rest of line is a single-line comment
        }
      }

      if (blockCommentDepth === 0) {
        codeOutsideComments += ch;
      }
      idx += 1;
    }

    const effective = codeOutsideComments.trim();
    const isBlank = effective.length === 0;
    const isImportOrMeta = IMPORT_OR_META_RE.test(effective);
    const isPureBranchHeader = /^\|\s*[a-zA-Z0-9_.\s]+=>$/.test(effective);

    if (isBlank || isImportOrMeta || isPureBranchHeader) {
      skippedLineNums.push(lineNum);
    } else if (trimmed.length === 0) {
      skippedLineNums.push(lineNum);
    } else {
      activeLineNums.push(lineNum);
    }
  }

  return { activeLineNums, skippedLineNums };
}

export interface PlannedChunk {
  index: number;
  label: string;
  line_start: number;
  line_end: number;
  active_lines: number[];
  context_start: number;
  context_end: number;
}

interface DeclarationBlock {
  label: string;
  signaturePreview: string;
  startLine: number;
  endLine: number;
}

/**
 * Identifies top-level Lean 4 declarations (theorem/lemma/def/example/etc.) so long files
 * are chunked along logical mathematical boundaries instead of arbitrarily mid-proof.
 */
export function extractDeclarationBlocks(allLines: string[]): DeclarationBlock[] {
  const starts: Array<{ label: string; signaturePreview: string; startLine: number }> = [];

  for (let i = 0; i < allLines.length; i++) {
    const line = allLines[i];
    // Top-level declarations start at column 0 (no leading indentation)
    if (/^\s/.test(line)) continue;
    const match = DECLARATION_HEADER_RE.exec(line.trim());
    if (match) {
      const kind = match[1];
      const name = match[2] ?? `dòng ${i + 1}`;
      const nextLine = (allLines[i + 1] ?? '').trim();
      const preview =
        line.trim().length < 110 && nextLine && !nextLine.startsWith('--') && !nextLine.startsWith('/-')
          ? `${line.trim()} ${nextLine}`.slice(0, 150)
          : line.trim().slice(0, 150);
      starts.push({
        label: `${kind} ${name}`,
        signaturePreview: `Dòng ${i + 1}: ${preview}`,
        startLine: i + 1,
      });
    }
  }

  if (starts.length === 0) {
    return [
      {
        label: 'Toàn bộ mã nguồn',
        signaturePreview: '',
        startLine: 1,
        endLine: allLines.length,
      },
    ];
  }

  const blocks: DeclarationBlock[] = [];
  if (starts[0].startLine > 1) {
    blocks.push({
      label: 'Phần khai báo đầu file',
      signaturePreview: '',
      startLine: 1,
      endLine: starts[0].startLine - 1,
    });
  }

  for (let i = 0; i < starts.length; i++) {
    const cur = starts[i];
    const nextStart = i + 1 < starts.length ? starts[i + 1].startLine - 1 : allLines.length;
    blocks.push({
      label: cur.label,
      signaturePreview: cur.signaturePreview,
      startLine: cur.startLine,
      endLine: nextStart,
    });
  }

  return blocks;
}

export function planDeclarationChunks(
  allLines: string[],
  activeLineNums: number[],
  maxLinesPerChunk = 12
): { chunks: PlannedChunk[]; declarationIndexText: string } {
  const blocks = extractDeclarationBlocks(allLines);
  const declarationIndexText = blocks
    .map((b) => b.signaturePreview)
    .filter(Boolean)
    .join('\n');

  const chunks: PlannedChunk[] = [];
  let chunkIndex = 0;

  for (const block of blocks) {
    const blockActive = activeLineNums.filter(
      (ln) => ln >= block.startLine && ln <= block.endLine
    );
    if (blockActive.length === 0) continue;

    if (blockActive.length <= maxLinesPerChunk) {
      chunks.push({
        index: chunkIndex++,
        label: block.label,
        line_start: blockActive[0],
        line_end: blockActive[blockActive.length - 1],
        active_lines: blockActive,
        context_start: Math.max(1, block.startLine - 4),
        context_end: Math.min(allLines.length, block.endLine + 2),
      });
    } else {
      const partCount = Math.ceil(blockActive.length / maxLinesPerChunk);
      for (let p = 0; p < partCount; p++) {
        const slice = blockActive.slice(p * maxLinesPerChunk, (p + 1) * maxLinesPerChunk);
        chunks.push({
          index: chunkIndex++,
          label: `${block.label} (phần ${p + 1}/${partCount})`,
          line_start: slice[0],
          line_end: slice[slice.length - 1],
          active_lines: slice,
          context_start: Math.max(block.startLine, slice[0] - 12),
          context_end: Math.min(allLines.length, slice[slice.length - 1] + 6),
        });
      }
    }
  }

  // Safety net: verify 100% of activeLineNums are covered (never lose a single active line)
  const covered = new Set(chunks.flatMap((c) => c.active_lines));
  const uncovered = activeLineNums.filter((ln) => !covered.has(ln));
  if (uncovered.length > 0) {
    chunks.push({
      index: chunkIndex++,
      label: 'Các dòng bổ sung',
      line_start: uncovered[0],
      line_end: uncovered[uncovered.length - 1],
      active_lines: uncovered,
      context_start: Math.max(1, uncovered[0] - 8),
      context_end: Math.min(allLines.length, uncovered[uncovered.length - 1] + 4),
    });
  }

  return { chunks, declarationIndexText };
}

/**
 * Pre-builds verbatim 1-to-1 line annotations for all 1..N lines of raw_code.
 * Every original line is preserved untouched in SQLite before any AI call starts.
 */
export function buildInitialLineAnnotations(
  allLines: string[],
  activeLineNums: number[]
): LineAnnotation[] {
  const activeSet = new Set(activeLineNums);
  return allLines.map((codeText, idx) => {
    const lineNum = idx + 1;
    const trimmed = codeText.trim();
    const isComment = trimmed.startsWith('--') || trimmed.startsWith('/-') || trimmed.endsWith('-/');

    if (activeSet.has(lineNum)) {
      return {
        line_num: lineNum,
        code_text: codeText,
        goal_before: null,
        goal_after: null,
        hover_items: [],
        vi_summary: 'Đang chờ phân tích chi tiết trạng thái chứng minh cho dòng này...',
        vi_detail:
          'Mã nguồn gốc đã được lưu nguyên vẹn. Hệ thống đang phân tích lần lượt từng lô định lý ở chế độ nền.',
        has_state_change: false,
      };
    }

    return {
      line_num: lineNum,
      code_text: codeText,
      goal_before: null,
      goal_after: null,
      hover_items: [],
      vi_summary: isComment
        ? 'Dòng chú thích giải thích ngữ cảnh bài toán.'
        : trimmed.length === 0
          ? 'Dòng trống giúp trình bày mã nguồn thoáng và dễ đọc.'
          : 'Dòng cấu trúc / import (được giữ nguyên vẹn, không làm đổi trạng thái chứng minh).',
      vi_detail: isComment
        ? 'Trình biên dịch Lean 4 bỏ qua dòng chú thích này.'
        : 'Bộ lọc rule-based xác định dòng này là khai báo module/import/cấu trúc và không làm thay đổi mục tiêu ⊢.',
      has_state_change: false,
    };
  });
}

export interface GeminiAnnotatedLine {
  line_num: number;
  goal_before: string;
  goal_after: string;
  has_state_change: boolean;
  vi_summary: string;
  vi_detail: string;
  hover_items: HoverSymbolInfo[];
}

const LINE_ANNOTATION_ARRAY_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      line_num: { type: Type.INTEGER },
      goal_before: { type: Type.STRING },
      goal_after: { type: Type.STRING },
      has_state_change: { type: Type.BOOLEAN },
      vi_summary: { type: Type.STRING },
      vi_detail: { type: Type.STRING },
      hover_items: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            token: { type: Type.STRING },
            kind: { type: Type.STRING },
            type_signature: { type: Type.STRING },
            docstring: { type: Type.STRING },
            vi_note: { type: Type.STRING },
          },
          required: ['token', 'kind', 'type_signature', 'docstring', 'vi_note'],
        },
      },
    },
    required: [
      'line_num',
      'goal_before',
      'goal_after',
      'has_state_change',
      'vi_summary',
      'vi_detail',
      'hover_items',
    ],
  },
};

const SYSTEM_INSTRUCTION = `Bạn là giáo sư toán học hình thức và chuyên gia Lean 4 sư phạm hàng đầu Việt Nam.
Nhiệm vụ: Giải phẫu từng dòng chứng minh Lean 4 cho học sinh và sinh viên.
Nguyên tắc bắt buộc:
1. BẮT BUỘC trả về ĐẦY ĐỦ tất cả các số dòng trong danh sách dòng mục tiêu — không được bỏ sót bất kỳ dòng nào.
2. Mỗi dòng phải có goal_before và goal_after chuẩn cú pháp Infoview của Lean 4 (giả thiết dạng "h : ...", mục tiêu bắt đầu bằng "⊢ ..."; nếu hoàn tất ghi "goals accomplished").
3. vi_summary: đúng 1 câu tiếng Việt ngắn gọn mô tả biến đổi từ goal_before sang goal_after.
4. vi_detail: 1-2 câu giải thích sư phạm ngắn gọn, trực quan lý do bước biến đổi đúng.
5. hover_items: liệt kê tối đa 3 định lý/bổ đề/tactic ĐẶC THÙ quan trọng nhất trên dòng đó (như Nat.div_add_mod, gcongr, interval_cases, Nat.modEq_iff_dvd'...) kèm type_signature chuẩn Lean 4, docstring tiếng Anh ngắn gọn (1 câu) và vi_note tiếng Việt (1-2 câu, dùng \`...\` quanh ký hiệu). Không cần lặp lại các ký hiệu cơ bản như ∀, →, ℕ nếu đã rõ ràng.`;

function normalizeHoverItems(rawItems: HoverSymbolInfo[] | undefined): HoverSymbolInfo[] {
  return (rawItems ?? []).slice(0, 6).map((h) => ({
    token: h.token,
    kind:
      h.kind === 'tactic' ||
      h.kind === 'theorem' ||
      h.kind === 'symbol' ||
      h.kind === 'keyword' ||
      h.kind === 'function'
        ? h.kind
        : 'tactic',
    type_signature: h.type_signature,
    docstring: h.docstring,
    vi_note: h.vi_note,
  }));
}

async function requestLinesFromGemini(params: {
  title: string;
  topic: LessonTopic;
  allLines: string[];
  chunk: PlannedChunk;
  targetLines: number[];
  declarationIndexText: string;
  lspByLine?: Map<number, LspExtractedLine>;
}): Promise<GeminiAnnotatedLine[]> {
  // Always include the declaration header line of this chunk + surrounding local window
  const windowLines: string[] = [];
  for (let ln = params.chunk.context_start; ln <= params.chunk.context_end; ln++) {
    windowLines.push(`${ln}: ${params.allLines[ln - 1] ?? ''}`);
  }

  const batchLsp = params.targetLines
    .map((ln) => params.lspByLine?.get(ln))
    .filter((x): x is LspExtractedLine => Boolean(x));

  const lspContextBlock =
    batchLsp.length > 0
      ? `\nDữ liệu Ground Truth từ Lean 4 LSP cho các dòng mục tiêu:\n${JSON.stringify(
          batchLsp,
          null,
          2
        )}\nBẮT BUỘC chỉ giải thích dựa trên đúng sự chênh lệch giữa goal_before và goal_after từ Lean LSP ở trên.`
      : `\nHãy phân tích chính xác trạng thái chứng minh Lean 4 (goal_before và goal_after với ký hiệu ⊢, hoặc "goals accomplished" khi hoàn tất) cho ĐẦY ĐỦ danh sách dòng mục tiêu sau: [${params.targetLines.join(', ')}].`;

  const indexSection = params.declarationIndexText
    ? `Mục lục các định lý/bổ đề trong toàn bộ file (để tham khảo ngữ cảnh):\n${params.declarationIndexText}\n\n`
    : '';

  const response = await generateStructuredJson({
    contents: `Tiêu đề bài học: ${params.title}
Chủ đề: ${params.topic}
Phân đoạn hiện tại: ${params.chunk.label}
${indexSection}Đoạn mã nguồn Lean 4 cục bộ (dòng ${params.chunk.context_start}–${params.chunk.context_end}):
${windowLines.join('\n')}
${lspContextBlock}`,
    systemInstruction: SYSTEM_INSTRUCTION,
    responseSchema: LINE_ANNOTATION_ARRAY_SCHEMA,
  });

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new Error('Gemini không trả về dữ liệu phân tích JSON hợp lệ.');
  }

  const parsed = JSON.parse(rawJson) as GeminiAnnotatedLine[];
  if (!Array.isArray(parsed)) {
    throw new Error('Dữ liệu JSON trả về không phải danh sách dòng hợp lệ.');
  }
  return parsed;
}

/**
 * Analyzes a single declaration chunk AND verifies every target line was returned.
 * If Gemini omits any active line(s), runs one targeted micro-retry for just the missing lines.
 */
export async function analyzeLeanChunk(params: {
  title: string;
  topic: LessonTopic;
  allLines: string[];
  chunk: PlannedChunk;
  declarationIndexText: string;
  lspByLine?: Map<number, LspExtractedLine>;
}): Promise<Array<Omit<LineAnnotation, 'code_text'>>> {
  const firstPass = await requestLinesFromGemini({
    ...params,
    targetLines: params.chunk.active_lines,
  });

  const byLine = new Map<number, GeminiAnnotatedLine>();
  for (const item of firstPass) {
    if (params.chunk.active_lines.includes(item.line_num)) {
      byLine.set(item.line_num, item);
    }
  }

  // Coverage verification: automatically retry any active line omitted by the LLM
  const missingLines = params.chunk.active_lines.filter((ln) => !byLine.has(ln));
  if (missingLines.length > 0 && missingLines.length <= params.chunk.active_lines.length) {
    try {
      const retryPass = await requestLinesFromGemini({
        ...params,
        targetLines: missingLines,
      });
      for (const item of retryPass) {
        if (missingLines.includes(item.line_num)) {
          byLine.set(item.line_num, item);
        }
      }
    } catch {
      // Keep first-pass results if micro-retry fails
    }
  }

  return params.chunk.active_lines.map((lineNum) => {
    const aiLine = byLine.get(lineNum);
    const lspLine = params.lspByLine?.get(lineNum);

    if (aiLine) {
      return {
        line_num: lineNum,
        goal_before: lspLine?.goal_before ?? aiLine.goal_before ?? null,
        goal_after: lspLine?.goal_after ?? aiLine.goal_after ?? null,
        hover_items: normalizeHoverItems(aiLine.hover_items),
        vi_summary: aiLine.vi_summary,
        vi_detail: aiLine.vi_detail,
        has_state_change: Boolean(aiLine.has_state_change),
      };
    }

    return {
      line_num: lineNum,
      goal_before: lspLine?.goal_before ?? null,
      goal_after: lspLine?.goal_after ?? null,
      hover_items: [],
      vi_summary: 'Dòng lệnh thuộc bước trung gian trong chứng minh Lean 4.',
      vi_detail:
        'Dòng mã này được giữ nguyên vẹn trong chứng minh. Bạn có thể di chuột lên từng ký hiệu hoặc bôi đen cả đoạn để diễn giải thành bài toán truyền thống.',
      has_state_change: false,
    };
  });
}

/**
 * Legacy synchronous endpoint wrapper (still supported for small files or direct API callers).
 */
export async function runAnalyzePipeline(input: {
  title: string;
  topic: LessonTopic;
  difficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao';
  raw_code: string;
}): Promise<AnalyzeResponse> {
  const startMs = Date.now();
  // Lossless normalization: only unify CRLF -> LF; preserve every single line verbatim
  const normalizedCode = input.raw_code.replace(/\r\n/g, '\n');
  const codeHash = sha256(normalizedCode);
  const allLines = normalizedCode.split('\n');
  const { activeLineNums, skippedLineNums } = filterProofLines(normalizedCode);

  const cachedLesson = getLessonByHash(codeHash);
  if (cachedLesson && cachedLesson.status === 'ready') {
    return {
      cached: true,
      worker_mode: leanLspWorker.isAvailable() ? 'lean-lsp' : 'rule-engine+gemini',
      lesson: cachedLesson,
      stats: {
        total_lines: allLines.length,
        filtered_out_lines: skippedLineNums.length,
        analyzed_lines: cachedLesson.step_count,
        sha256: codeHash,
        duration_ms: Date.now() - startMs,
      },
      lsp_trace: [
        {
          direction: 'pipeline',
          method: 'sqlite/cacheHit',
          summary: `Trùng khớp mã băm SHA-256 (${codeHash.slice(0, 12)}…) — trả về ngay từ cache SQLite`,
          payload: { code_hash: codeHash, lesson_id: cachedLesson.id },
        },
      ],
    };
  }

  const trace: LspTraceMessage[] = [
    {
      direction: 'pipeline',
      method: 'pipeline/sha256',
      summary: `Chưa có trong cache (SHA-256: ${codeHash.slice(0, 12)}…). Giữ nguyên vẹn ${allLines.length} dòng mã nguồn.`,
      payload: { code_hash: codeHash, total_lines: allLines.length },
    },
    {
      direction: 'pipeline',
      method: 'pipeline/ruleFilter',
      summary: `Bộ lọc Rule-based loại bỏ ${skippedLineNums.length} dòng trống/chú thích/import, giữ lại ${activeLineNums.length} dòng chứa lệnh.`,
      payload: { active_lines: activeLineNums, skipped_lines: skippedLineNums },
    },
  ];

  let lspLines: LspExtractedLine[] | null = null;
  let workerMode: 'lean-lsp' | 'rule-engine+gemini' = 'rule-engine+gemini';

  if (leanLspWorker.isAvailable()) {
    try {
      const lspResult = await leanLspWorker.analyzeFile(
        normalizedCode,
        `Lesson_${codeHash.slice(0, 8)}.lean`,
        activeLineNums
      );
      if (lspResult) {
        lspLines = lspResult.lines;
        trace.push(...lspResult.trace);
        workerMode = 'lean-lsp';
      }
    } catch {
      // Fallback cleanly to semantic Gemini mode
    }
  }

  const lspByLine = new Map<number, LspExtractedLine>(
    (lspLines ?? []).map((item) => [item.line_num, item])
  );

  const { chunks, declarationIndexText } = planDeclarationChunks(allLines, activeLineNums, 12);
  const fullAnnotations = buildInitialLineAnnotations(allLines, activeLineNums);
  const annByLine = new Map(fullAnnotations.map((a) => [a.line_num, a]));

  for (let i = 0; i < chunks.length; i += 2) {
    const wave = chunks.slice(i, i + 2);
    const results = await Promise.all(
      wave.map((chunk) =>
        analyzeLeanChunk({
          title: input.title,
          topic: input.topic,
          allLines,
          chunk,
          declarationIndexText,
          lspByLine,
        })
      )
    );
    for (const chunkAnns of results) {
      for (const ann of chunkAnns) {
        const target = annByLine.get(ann.line_num);
        if (target) {
          target.goal_before = ann.goal_before;
          target.goal_after = ann.goal_after;
          target.hover_items = ann.hover_items;
          target.vi_summary = ann.vi_summary;
          target.vi_detail = ann.vi_detail;
          target.has_state_change = ann.has_state_change;
        }
      }
    }
  }

  const savedLesson = saveAnalyzedLesson({
    title: input.title,
    topic: input.topic,
    difficulty: input.difficulty,
    raw_code: normalizedCode,
    code_hash: codeHash,
    annotations: fullAnnotations,
  });

  trace.push({
    direction: 'pipeline',
    method: 'sqlite/commit',
    summary: `Đã lưu toàn vẹn bài học #${savedLesson.id} (${savedLesson.line_annotations.length}/${allLines.length} dòng) vào SQLite.`,
    payload: {
      lesson_id: savedLesson.id,
      step_count: savedLesson.step_count,
      duration_ms: Date.now() - startMs,
    },
  });

  return {
    cached: false,
    worker_mode: workerMode,
    lesson: savedLesson,
    stats: {
      total_lines: allLines.length,
      filtered_out_lines: skippedLineNums.length,
      analyzed_lines: activeLineNums.length,
      sha256: codeHash,
      duration_ms: Date.now() - startMs,
    },
    lsp_trace: trace,
  };
}
