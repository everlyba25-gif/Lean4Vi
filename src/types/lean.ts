export type LessonTopic = 'Số học' | 'Tập hợp & Logic' | 'Bất đẳng thức';

export interface HoverSymbolInfo {
  token: string;
  kind: 'tactic' | 'theorem' | 'symbol' | 'keyword' | 'function';
  type_signature: string;
  docstring: string;
  vi_note: string;
  column?: number;
}

export interface LineAnnotation {
  id?: number;
  lesson_id?: number;
  line_num: number;
  code_text: string;
  goal_before: string | null;
  goal_after: string | null;
  hover_items: HoverSymbolInfo[];
  vi_summary: string;
  vi_detail: string;
  has_state_change: boolean;
}

export interface LessonSummary {
  id: number;
  title: string;
  topic: LessonTopic;
  difficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao';
  code_hash: string;
  status: string;
  created_at: string;
  step_count: number;
  line_count: number;
  is_builtin: boolean;
}

export interface LessonDetail extends LessonSummary {
  raw_code: string;
  line_annotations: LineAnnotation[];
}

export interface GlossaryEntry {
  id?: number;
  token: string;
  category: 'symbol' | 'tactic';
  vi_name: string;
  vi_short_desc: string;
  example: string;
}

export interface LspTraceMessage {
  direction: 'client→lean' | 'lean→client' | 'pipeline';
  method: string;
  summary: string;
  payload: Record<string, unknown>;
}

export interface AnalyzeResponse {
  cached: boolean;
  worker_mode: 'lean-lsp' | 'rule-engine+gemini';
  lesson: LessonDetail;
  stats: {
    total_lines: number;
    filtered_out_lines: number;
    analyzed_lines: number;
    sha256: string;
    duration_ms: number;
  };
  lsp_trace: LspTraceMessage[];
}

export interface SystemStats {
  lessons_count: number;
  annotations_count: number;
  glossary_count: number;
  lean_binary_available: boolean;
  db_path: string;
  topics: Array<{ topic: string; count: number }>;
}

export interface LineRange {
  startLine: number;
  endLine: number;
}

export interface TraditionalProofStep {
  line_start: number;
  line_end: number;
  lean_tactics: string;
  math_prose: string;
  formula?: string;
}

export interface TraditionalProof {
  heading: string;
  statement: string;
  steps: TraditionalProofStep[];
  conclusion: string;
  pedagogical_note: string;
  markdown_proof?: string;
}

export interface TranslateProofResponse {
  cached: boolean;
  start_line: number;
  end_line: number;
  proof: TraditionalProof;
}

export interface GenerateLeanResponse {
  title: string;
  topic: LessonTopic;
  difficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao';
  lean_code: string;
  strategy_summary: string;
}

export interface MathlibSearchHit {
  name: string;
  module: string;
  type: string;
  doc: string | null;
  docs_url: string;
  loogle_url: string;
}

export interface MathlibSearchResponse {
  query: string;
  effective_query: string;
  count: number;
  header: string;
  hits: MathlibSearchHit[];
  suggestions: string[];
  error?: string;
  cached: boolean;
  source: 'loogle.lean-lang.org';
}

export interface MathlibExplainResponse {
  name: string;
  module: string;
  vi_summary: string;
  vi_detail: string;
  vi_example: string;
  cached: boolean;
}

export interface AnalysisJobChunkInfo {
  index: number;
  label: string;
  line_start: number;
  line_end: number;
  active_lines: number[];
  status: 'pending' | 'running' | 'done' | 'failed';
  error?: string;
}

export interface AnalysisJobStatus {
  job_id: string;
  status: 'queued' | 'running' | 'completed' | 'partial' | 'failed';
  cached: boolean;
  lesson_id: number;
  title: string;
  sha256: string;
  total_lines: number;
  saved_lines: number;
  filtered_out_lines: number;
  total_active_lines: number;
  completed_active_lines: number;
  total_chunks: number;
  completed_chunks: number;
  failed_chunks: number;
  percent: number;
  current_label: string;
  duration_ms: number;
  chunks: AnalysisJobChunkInfo[];
  lsp_trace: LspTraceMessage[];
  error?: string;
  lesson?: LessonDetail;
}

