import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Info,
  Sparkles,
} from 'lucide-react';
import type { LineAnnotation } from '../types/lean.ts';
import { computeGoalDiff, type ParsedProofState } from '../utils/goalDiff.ts';

interface ExplainerPaneProps {
  annotation: LineAnnotation | null;
  totalLines: number;
  stepLines: number[];
  onSelectLine: (lineNum: number) => void;
  onInspectTokenInGlossary: (token: string) => void;
}

function ProofStateBlock({
  state,
  side,
}: {
  state: ParsedProofState;
  side: 'before' | 'after';
}) {
  if (state.empty) {
    return (
      <p className="text-xs text-slate-500 italic py-2">
        Không có trạng thái chứng minh tại dòng này.
      </p>
    );
  }

  if (state.unopened) {
    return (
      <p className="text-xs text-slate-500 py-2">
        Chưa mở khối chứng minh (trước lệnh <code className="font-mono text-slate-700">:= by</code>).
      </p>
    );
  }

  if (state.accomplished) {
    return (
      <div className="flex items-start gap-2.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-3 text-emerald-900">
        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <div>
          <div className="text-xs font-semibold text-emerald-800">
            Chứng minh hoàn tất
          </div>
          <div className="text-xs text-emerald-700 mt-0.5">
            Không còn mục tiêu nào cần chứng minh (<code className="font-mono">goals accomplished</code>).
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {state.cases.map((c, idx) => (
        <div
          key={`${side}-${idx}`}
          className={idx > 0 ? 'pt-3 border-t border-slate-200/80' : ''}
        >
          {c.caseName && (
            <div className="text-[11px] font-semibold text-slate-500 mb-1.5 font-mono">
              Nhánh {c.caseName}
            </div>
          )}

          {c.hypotheses.length > 0 && (
            <div className="space-y-1 mb-2.5">
              {c.hypotheses.map((h, hIdx) => {
                const isAdded = side === 'after' && h.status === 'added';
                const isModified = side === 'after' && h.status === 'modified';

                return (
                  <div
                    key={hIdx}
                    className={`flex items-baseline justify-between gap-2 rounded-md px-2 py-1 font-mono text-[12.5px] leading-relaxed ${
                      isAdded
                        ? 'bg-emerald-50 text-emerald-950 border border-emerald-200'
                        : isModified
                          ? 'bg-amber-50 text-amber-950 border border-amber-200'
                          : 'text-slate-700'
                    }`}
                  >
                    <span className="break-words min-w-0">
                      {h.name ? (
                        <>
                          <span className="font-semibold text-slate-900">{h.name}</span>
                          <span className="text-slate-400"> : </span>
                          <span>{h.type}</span>
                        </>
                      ) : (
                        h.raw
                      )}
                    </span>
                    {isAdded && (
                      <span className="text-[11px] font-sans font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                        + Mới
                      </span>
                    )}
                    {isModified && (
                      <span className="text-[11px] font-sans font-semibold text-amber-700 whitespace-nowrap shrink-0">
                        ~ Đổi
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {c.target && (
            <div
              className={`rounded-md px-2.5 py-2 border ${
                side === 'after' && c.target.status === 'modified'
                  ? 'bg-amber-50 border-amber-200 text-amber-950'
                  : side === 'after' && c.target.status === 'added'
                    ? 'bg-blue-50/70 border-blue-200 text-slate-900'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[11px] font-semibold text-slate-600">
                  Cần chứng minh:
                </span>
                {side === 'after' && c.target.status === 'modified' && (
                  <span className="text-[11px] font-semibold text-amber-800 whitespace-nowrap">
                    ~ Biến đổi
                  </span>
                )}
              </div>
              <div className="font-mono text-[13px] font-medium leading-relaxed break-words">
                {c.target.expression}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function ExplainerPane({
  annotation,
  totalLines,
  stepLines,
  onSelectLine,
  onInspectTokenInGlossary,
}: ExplainerPaneProps) {
  const [detailExpanded, setDetailExpanded] = useState(true);

  if (!annotation) {
    return (
      <div className="h-full flex items-center justify-center p-8 text-sm text-slate-500">
        Chọn một dòng mã Lean 4 ở cột trái để xem giải phẫu chứng minh.
      </div>
    );
  }

  const currentStepIdx = stepLines.indexOf(annotation.line_num);
  const prevStepLine = [...stepLines].reverse().find((l) => l < annotation.line_num);
  const nextStepLine = stepLines.find((l) => l > annotation.line_num);

  const diff = computeGoalDiff(annotation.goal_before, annotation.goal_after);

  return (
    <div className="h-full flex flex-col bg-slate-50/60 overflow-y-auto">
      {/* Sticky Line Step Navigation Subbar */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-5 py-3 bg-white border-b border-slate-200">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
            <span className="font-semibold text-slate-900">
              Dòng {annotation.line_num} / {totalLines}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {annotation.has_state_change
                ? currentStepIdx >= 0
                  ? `Bước biến đổi ${currentStepIdx + 1} / ${stepLines.length}`
                  : 'Có biến đổi trạng thái'
                : 'Dòng chú thích / cấu trúc'}
            </span>
          </div>
          <div className="font-mono text-xs text-slate-700 truncate mt-0.5">
            {annotation.code_text.trim() || '(dòng trống)'}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={prevStepLine === undefined}
            onClick={() => prevStepLine !== undefined && onSelectLine(prevStepLine)}
            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            title="Nhảy về bước chứng minh trước đó"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Bước trước</span>
          </button>
          <button
            type="button"
            disabled={nextStepLine === undefined}
            onClick={() => nextStepLine !== undefined && onSelectLine(nextStepLine)}
            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            title="Nhảy tới bước chứng minh tiếp theo"
          >
            <span>Bước sau</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3 Vertically Stacked Explainer Sections */}
      <div className="p-5 space-y-5">
        {/* Card 1: Dòng này làm gì? */}
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h3 className="text-sm font-semibold text-slate-900">
              1. Dòng này làm gì?
            </h3>
            {annotation.has_state_change && (
              <span className="text-xs font-medium text-blue-700">
                Thay đổi mục tiêu
              </span>
            )}
          </div>

          <p className="text-[15px] font-medium text-slate-900 leading-relaxed">
            {annotation.vi_summary}
          </p>

          {annotation.vi_detail && (
            <div className="mt-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDetailExpanded((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
              >
                {detailExpanded ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Thu gọn giải thích sư phạm</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Xem giải thích sư phạm chi tiết</span>
                  </>
                )}
              </button>
              {detailExpanded && (
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                  {annotation.vi_detail}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Card 2: Biến đổi trạng thái (Goal Diff) */}
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <h3 className="text-sm font-semibold text-slate-900">
              2. Biến đổi trạng thái (Goal Diff)
            </h3>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                + Giả thiết mới
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
                ~ Mục tiêu biến đổi
              </span>
            </div>
          </div>

          {!annotation.goal_before && !annotation.goal_after ? (
            <div className="flex items-start gap-2.5 rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600">
              <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <span>
                Dòng này là chú thích hoặc cấu trúc cú pháp nên không làm thay đổi trạng thái chứng minh. Hãy nhấn <strong>Bước sau</strong> hoặc dùng phím mũi tên <strong>↑ / ↓</strong> để chọn dòng có chấm xanh.
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
              {/* Trước dòng lệnh */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-200">
                  <span className="text-xs font-semibold text-slate-700">
                    Trước dòng lệnh
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    Goal Before
                  </span>
                </div>
                <ProofStateBlock state={diff.before} side="before" />
              </div>

              {/* Sau dòng lệnh */}
              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-200">
                  <span className="text-xs font-semibold text-blue-800 inline-flex items-center gap-1.5">
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>Sau dòng lệnh</span>
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    Goal After
                  </span>
                </div>
                <ProofStateBlock state={diff.after} side="after" />
              </div>
            </div>
          )}
        </section>

        {/* Card 3: Ký hiệu & Hàm trên dòng này */}
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              3. Ký hiệu & Hàm trên dòng này
            </h3>
            <span className="text-xs text-slate-500">
              Từ <code className="font-mono text-slate-700">textDocument/hover</code>
            </span>
          </div>

          {annotation.hover_items.length === 0 ? (
            <p className="text-xs text-slate-500 leading-relaxed">
              Không có định lý hay tactic mới cần trích xuất chữ ký kiểu trên dòng này. Bạn vẫn có thể di chuột trực tiếp vào bất kỳ ký hiệu nào ở cột mã nguồn bên trái để xem nhanh từ điển tiếng Việt.
            </p>
          ) : (
            <div className="space-y-3">
              {annotation.hover_items.map((item, idx) => (
                <div
                  key={`${item.token}-${idx}`}
                  className="rounded-lg border border-slate-200 p-3.5 hover:border-slate-300 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <code className="font-mono text-sm font-semibold text-blue-700">
                        {item.token}
                      </code>
                      <span className="text-xs text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs text-slate-500">
                        {item.kind === 'theorem'
                          ? 'Định lý / Bổ đề'
                          : item.kind === 'symbol'
                            ? 'Ký hiệu toán học'
                            : item.kind === 'function'
                              ? 'Hàm tạo'
                              : 'Chiến thuật (Tactic)'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectTokenInGlossary(item.token)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-blue-700 transition-colors whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Tra từ điển</span>
                    </button>
                  </div>

                  <div className="font-mono text-xs text-slate-800 bg-slate-50 border border-slate-200/80 rounded-md px-2.5 py-1.5 overflow-x-auto">
                    {item.type_signature}
                  </div>

                  {item.vi_note && (
                    <p className="text-xs text-slate-700 mt-2 leading-relaxed">
                      {item.vi_note}
                    </p>
                  )}

                  {item.docstring && (
                    <p className="text-[11.5px] text-slate-500 mt-1.5 italic leading-relaxed">
                      {item.docstring}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
            <Sparkles className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>
              Mẹo: Di chuột lên các ký hiệu như <code className="font-mono text-slate-700">∀</code>,{' '}
              <code className="font-mono text-slate-700">∃</code>,{' '}
              <code className="font-mono text-slate-700">rw</code>,{' '}
              <code className="font-mono text-slate-700">intro</code> ở khung bên trái để tra cứu tức thì (0ms).
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
