import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  Check,
  Code2,
  Copy,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import type { LineRange, TranslateProofResponse } from '../types/lean.ts';
import { getProofMarkdown } from '../utils/proofMarkdown.ts';

interface TraditionalProofPanelProps {
  selectedRange: LineRange | null;
  totalLines: number;
  result: TranslateProofResponse | null;
  loading: boolean;
  error: string | null;
  onTriggerTranslate: (range: LineRange, forceRefresh?: boolean) => void;
  onHighlightStepLines: (range: LineRange) => void;
}

export function TraditionalProofPanel({
  selectedRange,
  totalLines,
  result,
  loading,
  error,
  onTriggerTranslate,
  onHighlightStepLines,
}: TraditionalProofPanelProps) {
  const [copied, setCopied] = useState(false);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [markdownModalOpen, setMarkdownModalOpen] = useState(false);
  const [markdownViewTab, setMarkdownViewTab] = useState<'rendered' | 'source'>(
    'rendered'
  );

  const activeRange =
    selectedRange ??
    (result
      ? { startLine: result.start_line, endLine: result.end_line }
      : { startLine: 1, endLine: totalLines });

  const markdownContent = useMemo(
    () => (result ? getProofMarkdown(result.proof) : ''),
    [result]
  );

  // Close Markdown viewer modal cleanly with Escape
  useEffect(() => {
    if (!markdownModalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMarkdownModalOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [markdownModalOpen]);

  function handleCopyProof() {
    if (!result) return;
    const { proof } = result;
    const textParts = [
      proof.heading,
      '',
      `Đề bài / Mục tiêu: ${proof.statement}`,
      '',
      'Chứng minh:',
      ...proof.steps.map((s, idx) =>
        s.formula
          ? `${idx + 1}. ${s.math_prose}\n   ${s.formula}`
          : `${idx + 1}. ${s.math_prose}`
      ),
      '',
      proof.conclusion,
    ];
    navigator.clipboard
      ?.writeText(textParts.join('\n'))
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  }

  function handleCopyMarkdown() {
    if (!markdownContent) return;
    navigator.clipboard
      ?.writeText(markdownContent)
      .then(() => {
        setCopiedMarkdown(true);
        setTimeout(() => setCopiedMarkdown(false), 1800);
      })
      .catch(() => {});
  }

  if (loading) {
    return (
      <div className="p-8 flex flex-col items-center justify-center text-center min-h-[360px]">
        <Loader2 className="w-6 h-6 text-blue-700 animate-spin mb-3" />
        <div className="text-sm font-semibold text-slate-900">
          Đang chuyển đổi dòng {activeRange.startLine}–{activeRange.endLine} thành bài làm toán...
        </div>
        <p className="text-xs text-slate-500 mt-1.5 max-w-md leading-relaxed">
          Hệ thống đang đối chiếu mã Lean 4 cùng trạng thái Goal Before / Goal After để diễn giải chính xác theo văn phong toán tự luận tiếng Việt.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-white border border-red-200 rounded-xl p-5 flex items-start gap-3 text-sm text-red-800">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Không thể diễn giải đoạn mã</div>
            <p className="text-xs text-red-700 mt-1 leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={() => onTriggerTranslate(activeRange, true)}
              className="mt-3 px-3.5 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-4">
          <FileText className="w-8 h-8 text-blue-700 mx-auto" />
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Diễn giải Lean 4 thành bài làm toán truyền thống
            </h3>
            <p className="text-xs text-slate-600 mt-1.5 max-w-md mx-auto leading-relaxed">
              Kéo chuột bôi đen một đoạn mã (hoặc giữ <strong>Shift + Click</strong>) ở cột bên trái, rồi nhấn diễn giải để đọc đoạn chứng minh đó dưới dạng bài làm tự luận tiếng Việt mạch lạc.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onTriggerTranslate({ startLine: 1, endLine: totalLines })}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Diễn giải toàn bộ bài học (Dòng 1–{totalLines})
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { proof } = result;
  const rangeMismatch =
    selectedRange &&
    (selectedRange.startLine !== result.start_line ||
      selectedRange.endLine !== result.end_line);

  return (
    <div className="p-5 space-y-4">
      {rangeMismatch && selectedRange && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-indigo-950">
            Bạn vừa đánh dấu vùng mới{' '}
            <strong>
              Dòng {selectedRange.startLine}–{selectedRange.endLine}
            </strong>
            . Nhấn để cập nhật bài giải tương ứng.
          </div>
          <button
            type="button"
            onClick={() => onTriggerTranslate(selectedRange)}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Diễn giải dòng {selectedRange.startLine}–{selectedRange.endLine}
          </button>
        </div>
      )}

      {/* Textbook Solution Paper Sheet */}
      <article className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        {/* Paper Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums mb-1">
              <span className="font-semibold text-blue-700">Bài giải toán truyền thống</span>
              <span aria-hidden="true">·</span>
              <span>
                Phạm vi: Dòng {result.start_line}
                {result.end_line > result.start_line ? `–${result.end_line}` : ''}
              </span>
              {result.cached && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-700 font-medium">Đã lưu cache SQLite</span>
                </>
              )}
            </div>
            <h2 className="text-lg font-bold text-slate-900 leading-snug text-balance">
              {proof.heading}
            </h2>
          </div>

          {/* Compact Icon-Only Action Buttons: View Markdown + Copy + Refresh */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMarkdownViewTab('rendered');
                setMarkdownModalOpen(true);
              }}
              title="Xem bài giải dạng Markdown & công thức toán (KaTeX)"
              aria-label="Xem bài giải dạng Markdown và công thức toán"
              className="inline-flex items-center justify-center w-9 h-9 text-blue-700 bg-blue-50/70 border border-blue-200 hover:bg-blue-100/80 rounded-lg transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleCopyProof}
              title={copied ? 'Đã sao chép bài giải' : 'Sao chép bài giải'}
              aria-label="Sao chép bài giải"
              className="inline-flex items-center justify-center w-9 h-9 text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="w-4 h-4 text-emerald-700" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                onTriggerTranslate(
                  { startLine: result.start_line, endLine: result.end_line },
                  true
                )
              }
              title="Viết lại diễn giải mới"
              aria-label="Viết lại diễn giải mới"
              className="inline-flex items-center justify-center w-9 h-9 text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Statement */}
        <div className="rounded-lg bg-slate-50 border border-slate-200/90 px-4 py-3.5">
          <div className="text-xs font-semibold text-slate-600 mb-1">
            Bài toán / Mục tiêu đoạn chứng minh
          </div>
          <p className="text-sm font-medium text-slate-900 leading-relaxed">
            {proof.statement}
          </p>
        </div>

        {/* Flowing Traditional Proof Steps */}
        <div className="space-y-4">
          <div className="text-sm font-bold text-slate-900 underline decoration-slate-300 underline-offset-4">
            Chứng minh:
          </div>

          <div className="space-y-4">
            {proof.steps.map((step, idx) => {
              const label =
                step.line_start === step.line_end
                  ? `Dòng ${step.line_start}`
                  : `Dòng ${step.line_start}–${step.line_end}`;

              return (
                <div
                  key={`${step.line_start}-${step.line_end}-${idx}`}
                  className="group rounded-lg border border-transparent hover:border-slate-200 hover:bg-slate-50/70 p-3 -mx-3 transition-colors"
                >
                  <p className="text-[15px] text-slate-800 leading-7">
                    {step.math_prose}
                  </p>

                  {step.formula && (
                    <div className="my-2.5 px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[13.5px] font-medium text-slate-900 text-center overflow-x-auto">
                      {step.formula}
                    </div>
                  )}

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <button
                      type="button"
                      onClick={() =>
                        onHighlightStepLines({
                          startLine: step.line_start,
                          endLine: step.line_end,
                        })
                      }
                      className="font-mono text-[11.5px] font-medium text-blue-700 hover:text-blue-900 hover:underline cursor-pointer tabular-nums"
                    >
                      Đối chiếu {label}
                    </button>
                    {step.lean_tactics && (
                      <>
                        <span aria-hidden="true">·</span>
                        <code className="font-mono text-[11.5px] text-slate-600">
                          {step.lean_tactics}
                        </code>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Conclusion */}
          {proof.conclusion && (
            <div className="pt-3 border-t border-slate-100 flex items-baseline justify-between gap-4">
              <p className="text-[15px] font-semibold text-slate-900 leading-relaxed">
                {proof.conclusion}
              </p>
              <span
                className="font-mono text-sm font-bold text-slate-900 shrink-0"
                title="Điều phải chứng minh"
              >
                ∎
              </span>
            </div>
          )}
        </div>

        {/* Pedagogical Bridge Note */}
        {proof.pedagogical_note && (
          <div className="pt-4 border-t border-slate-200 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
            <BookMarked className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-800">
                Ghi chú đối chiếu Lean 4 và bài làm tự luận:{' '}
              </span>
              <span>{proof.pedagogical_note}</span>
            </div>
          </div>
        )}
      </article>

      {/* Full Markdown + KaTeX Math Proof Viewer Modal */}
      {markdownModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xem bài giải toán dạng Markdown và công thức toán"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4 sm:p-6"
          onClick={() => setMarkdownModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] bg-white border border-slate-200 rounded-xl shadow-xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Toolbar */}
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-sm font-semibold text-slate-900 truncate">
                  Bài giải Markdown & Công thức toán
                </span>
                <span className="text-xs text-slate-500 tabular-nums hidden sm:inline">
                  Dòng {result.start_line}–{result.end_line}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setMarkdownViewTab('rendered')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      markdownViewTab === 'rendered'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Định dạng toán</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarkdownViewTab('source')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      markdownViewTab === 'source'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>Mã Markdown</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  title={copiedMarkdown ? 'Đã sao chép Markdown' : 'Sao chép mã Markdown'}
                  aria-label="Sao chép mã Markdown"
                  className="inline-flex items-center justify-center w-9 h-9 text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  {copiedMarkdown ? (
                    <Check className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setMarkdownModalOpen(false)}
                  title="Đóng"
                  aria-label="Đóng cửa sổ xem Markdown"
                  className="inline-flex items-center justify-center w-9 h-9 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto px-6 py-6 sm:px-8 sm:py-7 bg-white">
              {markdownViewTab === 'rendered' ? (
                <div className="lean-markdown-prose">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm, remarkMath]}
                    rehypePlugins={[rehypeKatex]}
                  >
                    {markdownContent}
                  </ReactMarkdown>
                </div>
              ) : (
                <pre className="font-mono text-xs leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-4 text-slate-800 whitespace-pre-wrap break-words">
                  {markdownContent}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
