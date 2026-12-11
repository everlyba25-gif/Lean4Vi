import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  Clock,
  Database,
  FileCode2,
  Loader2,
  PenLine,
  Play,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type {
  AnalysisJobStatus,
  GenerateLeanResponse,
  LessonDetail,
  LessonTopic,
} from '../types/lean.ts';

interface AdminAnalyzeViewProps {
  onLessonSaved: (lesson: LessonDetail) => void;
  onOpenLesson: (lessonId: number) => void;
}

const VIETNAMESE_PROBLEM_PRESETS: Array<{
  label: string;
  topicHint: LessonTopic;
  problem: string;
}> = [
  {
    label: 'Chẵn + Lẻ = Lẻ',
    topicHint: 'Số học',
    problem:
      'Chứng minh rằng với mọi số nguyên m và n, nếu m là số chẵn và n là số lẻ thì m + n là số lẻ.',
  },
  {
    label: 'BĐT 4ab ≤ (a + b)²',
    topicHint: 'Bất đẳng thức',
    problem:
      'Chứng minh rằng với mọi số thực a và b, ta luôn có bất đẳng thức 4 * a * b ≤ (a + b) ^ 2.',
  },
  {
    label: 'Bắc cầu tập con (A ⊆ B ⊆ C)',
    topicHint: 'Tập hợp & Logic',
    problem:
      'Cho ba tập hợp A, B, C cùng kiểu phần tử α. Chứng minh rằng nếu A ⊆ B và B ⊆ C thì A ⊆ C.',
  },
];

const SAMPLE_TEMPLATES: Array<{
  label: string;
  title: string;
  topic: LessonTopic;
  difficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao';
  code: string;
}> = [
  {
    label: 'Mẫu mới: Tính kết hợp phép cộng',
    title: 'Tính kết hợp của phép cộng số tự nhiên ((a + b) + c = a + (b + c))',
    topic: 'Số học',
    difficulty: 'Cơ bản',
    code: `-- Chứng minh (a + b) + c = a + (b + c) bằng quy nạp theo c
theorem nat_add_assoc (a b c : ℕ) : (a + b) + c = a + (b + c) := by
  induction c with
  | zero =>
    rfl
  | succ k ih =>
    rw [Nat.add_succ, Nat.add_succ, Nat.add_succ]
    rw [ih]`,
  },
  {
    label: 'Mẫu mới: Luật phân phối tập hợp',
    title: 'Phân phối của giao đối với hợp: A ∩ (B ∪ C) ⊆ (A ∩ B) ∪ (A ∩ C)',
    topic: 'Tập hợp & Logic',
    difficulty: 'Trung bình',
    code: `-- Chứng minh A ∩ (B ∪ C) ⊆ (A ∩ B) ∪ (A ∩ C)
theorem inter_union_subset {α : Type} (A B C : Set α) :
    A ∩ (B ∪ C) ⊆ (A ∩ B) ∪ (A ∩ C) := by
  intro x hx
  rcases hx with ⟨hxA, hxBC⟩
  cases hxBC with
  | inl hxB =>
    left
    exact ⟨hxA, hxB⟩
  | inr hxC =>
    right
    exact ⟨hxA, hxC⟩`,
  },
  {
    label: 'Kiểm tra SHA-256 Cache Hit (Bài 1)',
    title: 'Bài 1: Phép cộng với 0 và tính phản xạ (n + 0 = n)',
    topic: 'Số học',
    difficulty: 'Cơ bản',
    code: `-- Bài 1: Chứng minh 0 + n = n bằng quy nạp trên số tự nhiên
theorem zero_add_eq (n : ℕ) : 0 + n = n := by
  induction n with
  | zero =>
    rfl
  | succ k ih =>
    rw [Nat.add_succ]
    rw [ih]`,
  },
];

async function readApiJson<T>(
  res: Response,
  fallbackLabel: string
): Promise<T & { error?: string }> {
  const rawText = await res.text();
  try {
    return JSON.parse(rawText) as T & { error?: string };
  } catch {
    const looksLikeHtml = /^\s*<!doctype|^\s*<html/i.test(rawText);
    if (res.status === 504 || res.status === 502 || res.status === 503 || looksLikeHtml) {
      throw new Error(
        `Máy chủ xử lý quá thời gian chờ hoặc tạm gián đoạn (HTTP ${res.status}). Vui lòng thử lại.`
      );
    }
    throw new Error(`${fallbackLabel} (HTTP ${res.status}).`);
  }
}

export function AdminAnalyzeView({
  onLessonSaved,
  onOpenLesson,
}: AdminAnalyzeViewProps) {
  // Step 1: Vietnamese Math Problem -> Lean 4 Synthesizer
  const [problemText, setProblemText] = useState(
    VIETNAMESE_PROBLEM_PRESETS[0].problem
  );
  const [generatingLean, setGeneratingLean] = useState(false);
  const [generateStage, setGenerateStage] = useState<string>('');
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [generatedStrategy, setGeneratedStrategy] = useState<string | null>(null);
  const [justLoadedCode, setJustLoadedCode] = useState(false);

  // Step 2: Lean 4 Source Input & Background Job State
  const [title, setTitle] = useState(SAMPLE_TEMPLATES[0].title);
  const [topic, setTopic] = useState<LessonTopic>(SAMPLE_TEMPLATES[0].topic);
  const [difficulty, setDifficulty] = useState<'Cơ bản' | 'Trung bình' | 'Nâng cao'>(
    SAMPLE_TEMPLATES[0].difficulty
  );
  const [rawCode, setRawCode] = useState(SAMPLE_TEMPLATES[0].code);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [job, setJob] = useState<AnalysisJobStatus | null>(null);

  const codeInputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const lastSavedLessonIdRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopPolling();
  }, []);

  const isJobActive =
    submitting || job?.status === 'queued' || job?.status === 'running';

  const startPollingJob = (jobId: string) => {
    stopPolling();

    const pollOnce = async () => {
      try {
        const res = await fetch(`/api/admin/analyze/jobs/${encodeURIComponent(jobId)}`);
        const data = await readApiJson<AnalysisJobStatus>(
          res,
          'Không thể đọc tiến độ phân tích'
        );
        if (!res.ok) {
          throw new Error(data.error || `Không thể đọc tiến độ (HTTP ${res.status}).`);
        }

        setJob(data);

        if (data.status === 'queued' || data.status === 'running') {
          pollTimerRef.current = window.setTimeout(pollOnce, 1200);
          return;
        }

        // Terminal state: completed, partial, or failed (lesson shell is ALWAYS saved losslessly)
        if (data.lesson && lastSavedLessonIdRef.current !== data.lesson.id) {
          lastSavedLessonIdRef.current = data.lesson.id;
          onLessonSaved(data.lesson);
        } else if (data.lesson) {
          onLessonSaved(data.lesson);
        }

        if (data.error) {
          setError(data.error);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Mất kết nối tạm thời khi theo dõi tiến độ phân tích.'
        );
      }
    };

    pollTimerRef.current = window.setTimeout(pollOnce, 900);
  };

  async function runAnalyzeAndPersist(payload: {
    title: string;
    topic: LessonTopic;
    difficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao';
    raw_code: string;
  }) {
    stopPolling();
    setError(null);
    setJob(null);
    setSubmitting(true);
    lastSavedLessonIdRef.current = null;

    try {
      const res = await fetch('/api/admin/analyze/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await readApiJson<AnalysisJobStatus>(
        res,
        'Không thể khởi chạy tiến trình phân tích'
      );
      if (!res.ok) {
        throw new Error(data.error || `Yêu cầu thất bại (HTTP ${res.status}).`);
      }

      setJob(data);

      if (data.status === 'completed' && data.lesson) {
        lastSavedLessonIdRef.current = data.lesson.id;
        onLessonSaved(data.lesson);
      } else if (data.status === 'queued' || data.status === 'running') {
        startPollingJob(data.job_id);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Đã xảy ra lỗi khi khởi chạy pipeline phân tích.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetryFailedChunks() {
    if (!job) return;
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/analyze/jobs/${encodeURIComponent(job.job_id)}/retry`,
        { method: 'POST' }
      );
      const data = await readApiJson<AnalysisJobStatus>(
        res,
        'Không thể chạy tiếp các phân đoạn chưa hoàn tất'
      );
      if (!res.ok) {
        throw new Error(data.error || `Không thể chạy tiếp (HTTP ${res.status}).`);
      }
      setJob(data);
      if (data.status === 'queued' || data.status === 'running') {
        startPollingJob(data.job_id);
      } else if (data.lesson) {
        onLessonSaved(data.lesson);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Lỗi khi chạy tiếp phân đoạn.'
      );
    }
  }

  async function handleGenerateLean(autoSave: boolean) {
    if (!problemText.trim()) return;

    setGenerateError(null);
    setGeneratedStrategy(null);
    setGeneratingLean(true);
    setGenerateStage('Đang phân tích đề bài và viết chứng minh Lean 4...');

    try {
      const res = await fetch('/api/admin/generate-lean', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problem_text: problemText.trim(),
        }),
      });

      const data = await readApiJson<GenerateLeanResponse>(
        res,
        'Không thể sinh mã Lean 4'
      );
      if (!res.ok) {
        throw new Error(
          data.error || `Không thể sinh mã Lean 4 (HTTP ${res.status}).`
        );
      }

      setTitle(data.title);
      setTopic(data.topic);
      setDifficulty(data.difficulty);
      setRawCode(data.lean_code);
      setGeneratedStrategy(data.strategy_summary);
      setJob(null);
      setError(null);
      setJustLoadedCode(true);

      setTimeout(() => setJustLoadedCode(false), 2400);

      if (autoSave) {
        setGenerateStage('Đã sinh mã Lean 4 — đang khởi chạy phân tích nền...');
        await runAnalyzeAndPersist({
          title: data.title,
          topic: data.topic,
          difficulty: data.difficulty,
          raw_code: data.lean_code,
        });
      } else {
        setTimeout(() => {
          codeInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 60);
      }
    } catch (err) {
      setGenerateError(
        err instanceof Error
          ? err.message
          : 'Đã xảy ra lỗi khi giải đề bài sang mã Lean 4.'
      );
    } finally {
      setGeneratingLean(false);
      setGenerateStage('');
    }
  }

  function handleUploadLeanFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      if (!text.trim()) return;
      setRawCode(text.replace(/\r\n/g, '\n'));
      const cleanName = file.name.replace(/\.lean$/i, '').replace(/[_-]+/g, ' ').trim();
      if (cleanName) {
        setTitle(cleanName.slice(0, 140));
      }
      setError(null);
      setJob(null);
      setJustLoadedCode(true);
      setTimeout(() => setJustLoadedCode(false), 2000);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await runAnalyzeAndPersist({
      title,
      topic,
      difficulty,
      raw_code: rawCode,
    });
  }

  const lineCount = rawCode.replace(/\r\n/g, '\n').split('\n').length;
  const charCount = rawCode.length;

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="pb-6 border-b border-slate-200">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Nạp bài học Lean 4 &amp; Giải toán từ đề tiếng Việt
        </h1>
        <p className="text-sm text-slate-600 mt-1.5 max-w-3xl leading-relaxed">
          Hỗ trợ nạp cả các file <code className="font-mono text-slate-800">.lean</code> dài và phức tạp (tới <strong>150.000 ký tự / ~3.000 dòng</strong>): hệ thống khóa lưu nguyên vẹn 100% mã nguồn trước, sau đó tự động tách theo từng <code className="font-mono text-slate-800">theorem / lemma</code> để phân tích nền bất đồng bộ mà không bị quá thời gian chờ hay thất lạc dòng mã.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6 items-start">
        {/* Left Column: Vietnamese Problem Synthesizer + Lean 4 Input Form */}
        <div className="lg:col-span-7 space-y-5">
          {/* Card A: Vietnamese Traditional Math Problem -> Lean 4 Code */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleGenerateLean(true);
            }}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <PenLine className="w-4 h-4 text-blue-700" />
                <span className="text-sm font-semibold text-slate-900">
                  1. Nhập đề bài toán tiếng Việt → Sinh mã Lean 4 &amp; Lưu bài
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {VIETNAMESE_PROBLEM_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setProblemText(preset.problem);
                      setGenerateError(null);
                    }}
                    className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="vietnamese-problem"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Mô tả đề bài toán truyền thống (tiếng Việt)
              </label>
              <textarea
                id="vietnamese-problem"
                rows={3}
                required
                maxLength={2000}
                value={problemText}
                onChange={(e) => setProblemText(e.target.value)}
                placeholder="Ví dụ: Chứng minh rằng với mọi số thực a, b ta luôn có a² + b² ≥ 2ab."
                className="w-full px-3.5 py-2.5 text-sm leading-relaxed bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600"
              />
            </div>

            {generateError && (
              <div className="flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{generateError}</span>
              </div>
            )}

            {generatedStrategy && (
              <div className="flex items-start gap-2.5 rounded-lg bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-950">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-semibold text-emerald-900">
                    {job?.status === 'completed'
                      ? 'Đã sinh mã Lean 4, phân tích và lưu vào danh sách bài học'
                      : 'Đã nạp mã Lean 4 vào khung bên dưới'}
                  </div>
                  <p className="text-emerald-800 leading-relaxed">
                    {generatedStrategy}
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={generatingLean || isJobActive || !problemText.trim()}
                onClick={() => void handleGenerateLean(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>Chỉ nạp vào khung để sửa</span>
              </button>
              <button
                type="submit"
                disabled={generatingLean || isJobActive || !problemText.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {generatingLean ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{generateStage || 'Đang xử lý...'}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Giải sang Lean 4 &amp; Lưu bài mới</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Card B: Lean 4 Source Code Input & Background Job Submission */}
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <span className="text-sm font-semibold text-slate-900">
                2. Khung mã nguồn .lean &amp; Phân tích nền toàn vẹn
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".lean,.txt"
                  onChange={handleUploadLeanFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Tải file .lean</span>
                </button>
                {SAMPLE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      setTitle(tpl.title);
                      setTopic(tpl.topic);
                      setDifficulty(tpl.difficulty);
                      setRawCode(tpl.code);
                      setGeneratedStrategy(null);
                      setError(null);
                      setJob(null);
                    }}
                    className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="lesson-title"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Tên bài học
              </label>
              <input
                id="lesson-title"
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: IMO 1964 Q1 — Chia hết cho 7 với 2^n ± 1"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="lesson-topic"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Chủ đề
                </label>
                <select
                  id="lesson-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value as LessonTopic)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600"
                >
                  <option value="Số học">Số học</option>
                  <option value="Tập hợp & Logic">Tập hợp &amp; Logic</option>
                  <option value="Bất đẳng thức">Bất đẳng thức</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="lesson-difficulty"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Mức độ
                </label>
                <select
                  id="lesson-difficulty"
                  value={difficulty}
                  onChange={(e) =>
                    setDifficulty(
                      e.target.value as 'Cơ bản' | 'Trung bình' | 'Nâng cao'
                    )
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600"
                >
                  <option value="Cơ bản">Cơ bản</option>
                  <option value="Trung bình">Trung bình</option>
                  <option value="Nâng cao">Nâng cao</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="lesson-code"
                  className="text-xs font-semibold text-slate-700"
                >
                  Nội dung file Lean 4 (.lean)
                </label>
                <span className="text-xs text-slate-500 tabular-nums">
                  {justLoadedCode ? 'Đã nạp mã nguồn · ' : ''}
                  {lineCount.toLocaleString('vi-VN')} dòng ·{' '}
                  {charCount.toLocaleString('vi-VN')} / 150.000 ký tự
                </span>
              </div>
              <textarea
                ref={codeInputRef}
                id="lesson-code"
                required
                rows={13}
                value={rawCode}
                onChange={(e) => setRawCode(e.target.value)}
                spellCheck={false}
                className={`w-full px-3.5 py-3 font-mono text-[13px] leading-relaxed rounded-lg text-slate-900 transition-colors focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600 ${
                  justLoadedCode
                    ? 'bg-emerald-50/50 border border-emerald-400 ring-2 ring-emerald-500/20'
                    : 'bg-slate-50 border border-slate-200'
                }`}
              />
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-200 p-3.5 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-slate-500">
                Toàn bộ {lineCount.toLocaleString('vi-VN')} dòng mã nguồn sẽ được khóa lưu nguyên vẹn 1-đối-1 trước khi chạy phân tích.
              </span>
              <button
                type="submit"
                disabled={isJobActive || generatingLean}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isJobActive ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang phân tích nền...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Chạy phân tích &amp; Lưu bài</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Live Background Job Monitor & Lossless Integrity Check */}
        <div className="lg:col-span-5 space-y-4">
          {!job && !submitting && !generatingLean && (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                <FileCode2 className="w-4 h-4 text-blue-700" />
                <span>Quy trình phân tích toàn vẹn cho file dài</span>
              </div>
              <ol className="space-y-3 text-xs text-slate-600 leading-relaxed">
                <li>
                  <strong className="text-slate-900">1. Khóa lưu 100% mã nguồn trước:</strong> Toàn bộ file <code className="font-mono">.lean</code> (giữ nguyên mọi dòng chú thích, import, định lý, bổ đề) được lưu 1-đối-1 vào SQLite ngay lập tức — tuyệt đối không mất dòng nào.
                </li>
                <li>
                  <strong className="text-slate-900">2. Tách theo cấu trúc định lý:</strong> Tự động nhận diện ranh giới từng <code className="font-mono">theorem</code> / <code className="font-mono">lemma</code> / <code className="font-mono">def</code> và tạo mục lục chữ ký chung làm ngữ cảnh.
                </li>
                <li>
                  <strong className="text-slate-900">3. Chạy nền bất đồng bộ (không timeout):</strong> Phân tích lần lượt từng phân đoạn, tự kiểm tra bù dòng bị sót và lưu cuốn chiếu vào SQLite ngay khi xong mỗi phân đoạn.
                </li>
                <li>
                  <strong className="text-slate-900">4. Tự phục hồi khi quá tải:</strong> Nếu một phân đoạn gặp lỗi 429/503, bạn chỉ cần bấm <strong>Chạy tiếp phân đoạn lỗi</strong> mà không cần chạy lại từ đầu.
                </li>
              </ol>
            </div>
          )}

          {(submitting || generatingLean) && !job && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-center">
              <Loader2 className="w-6 h-6 text-blue-700 animate-spin mx-auto mb-3" />
              <div className="text-sm font-semibold text-slate-900">
                {generatingLean
                  ? generateStage || 'Đang giải đề bài sang mã Lean 4...'
                  : 'Đang khóa lưu nguyên vẹn mã nguồn & khởi tạo tiến trình nền...'}
              </div>
            </div>
          )}

          {job && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              {/* Status Header */}
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-start gap-2.5 min-w-0">
                  {job.status === 'completed' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  ) : job.status === 'running' || job.status === 'queued' ? (
                    <Loader2 className="w-5 h-5 text-blue-700 animate-spin shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">
                      {job.cached
                        ? 'Khớp Cache SHA-256 — Bài học đã sẵn sàng'
                        : job.status === 'completed'
                          ? 'Hoàn tất phân tích & lưu toàn vẹn vào SQLite'
                          : job.status === 'running' || job.status === 'queued'
                            ? `Đang phân tích nền (${job.percent}%)`
                            : job.status === 'partial'
                              ? 'Hoàn tất một phần — có thể chạy tiếp phân đoạn lỗi'
                              : 'Phân tích tạm dừng (mã nguồn vẫn đã lưu đủ)'}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      Bài học #{job.lesson_id} · {(job.duration_ms / 1000).toFixed(1)}s
                    </div>
                  </div>
                </div>
              </div>

              {/* Lossless Integrity Verification Strip */}
              <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50/70 border border-emerald-200/80 px-3 py-2 text-xs text-emerald-900">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Toàn vẹn mã nguồn:</span>
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {job.saved_lines}/{job.total_lines} dòng (100%)
                </span>
              </div>

              {/* Real-time Progress Bar */}
              <div>
                <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                  <span className="text-slate-700 font-medium truncate">
                    {job.current_label}
                  </span>
                  <span className="font-mono font-semibold text-blue-700 tabular-nums shrink-0">
                    {job.percent}%
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      job.status === 'completed'
                        ? 'bg-emerald-600'
                        : job.status === 'partial' || job.status === 'failed'
                          ? 'bg-amber-500'
                          : 'bg-blue-700'
                    }`}
                    style={{ width: `${Math.max(4, job.percent)}%` }}
                  />
                </div>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                  <div className="text-base font-bold text-slate-900 tabular-nums">
                    {job.total_lines}
                  </div>
                  <div className="text-[11px] text-slate-500">Tổng dòng gốc</div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                  <div className="text-base font-bold text-slate-700 tabular-nums">
                    {job.completed_chunks}/{job.total_chunks || 1}
                  </div>
                  <div className="text-[11px] text-slate-500">Phân đoạn xong</div>
                </div>
                <div className="rounded-lg bg-blue-50/70 border border-blue-200 p-2.5">
                  <div className="text-base font-bold text-blue-800 tabular-nums">
                    {job.completed_active_lines}/{job.total_active_lines}
                  </div>
                  <div className="text-[11px] text-blue-700">Dòng giải phẫu</div>
                </div>
              </div>

              {/* Per-Declaration Chunk Progress List */}
              {job.chunks.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Tiến độ từng phân đoạn định lý ({job.chunks.length} lô)
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {job.chunks.map((chunk) => (
                      <div
                        key={chunk.index}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/90 px-3 py-2 text-xs bg-slate-50/50"
                      >
                        <div className="min-w-0">
                          <div className="font-mono font-semibold text-slate-800 truncate">
                            {chunk.label}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            Dòng {chunk.line_start}–{chunk.line_end} ({chunk.active_lines.length} dòng lệnh)
                          </div>
                        </div>
                        <span className="shrink-0">
                          {chunk.status === 'done' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : chunk.status === 'running' ? (
                            <Loader2 className="w-4 h-4 text-blue-700 animate-spin" />
                          ) : chunk.status === 'failed' ? (
                            <AlertCircle className="w-4 h-4 text-amber-600" />
                          ) : (
                            <Clock className="w-4 h-4 text-slate-400" />
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Retry Failed Chunks CTA */}
              {(job.status === 'partial' || job.status === 'failed') &&
                job.failed_chunks > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleRetryFailedChunks()}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      Chạy tiếp {job.failed_chunks} phân đoạn chưa hoàn tất (giữ nguyên phần đã xong)
                    </span>
                  </button>
                )}

              {/* Live Trace Log */}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
                  <Database className="w-3.5 h-3.5 text-slate-500" />
                  <span>Nhật ký luồng xử lý ({job.lsp_trace.length} bước)</span>
                </div>
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {job.lsp_trace.map((step, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-slate-200 p-2.5 text-xs bg-slate-50/50"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="font-semibold text-blue-700">{step.method}</span>
                        <span className="text-slate-400">{step.direction}</span>
                      </div>
                      <p className="text-slate-700 mt-1 leading-relaxed">{step.summary}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Open Lesson Action (available immediately when finished, or even partial since 100% raw_code is saved) */}
              {job.lesson_id > 0 && (job.status === 'completed' || job.status === 'partial') && (
                <button
                  type="button"
                  onClick={() => onOpenLesson(job.lesson_id)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  <span>Mở bài học trong trình giải phẫu 2 cột</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
