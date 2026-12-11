import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ExternalLink,
  Globe,
  Languages,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import type {
  GlossaryEntry,
  MathlibExplainResponse,
  MathlibSearchHit,
  MathlibSearchResponse,
} from '../types/lean.ts';

interface GlossaryViewProps {
  glossary: GlossaryEntry[];
  initialQuery?: string;
}

const SAMPLE_MATHLIB_QUERIES = [
  'Nat.add_succ',
  'sq_nonneg',
  'Algebra',
  'Set.mem_inter',
  'add_le_add_right',
  '_ + _ = _ + _',
];

function isSafeHttpsUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function renderInlineCode(text: string) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code key={idx} className="cm-lean-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function GlossaryView({ glossary, initialQuery = '' }: GlossaryViewProps) {
  const [mode, setMode] = useState<'local' | 'online'>('local');
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<'all' | 'symbol' | 'tactic'>('all');

  // Online Mathlib4 / Loogle lookup state
  const [onlineQuery, setOnlineQuery] = useState(initialQuery || 'Nat.add_succ');
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineResult, setOnlineResult] = useState<MathlibSearchResponse | null>(null);

  // Per-hit on-demand Vietnamese explanations
  const [explanations, setExplanations] = useState<Record<string, MathlibExplainResponse>>({});
  const [explainingKey, setExplainingKey] = useState<string | null>(null);
  const [explainErrors, setExplainErrors] = useState<Record<string, string>>({});

  const runOnlineSearch = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setOnlineLoading(true);
    setOnlineError(null);

    try {
      const res = await fetch(
        `/api/mathlib/search?q=${encodeURIComponent(trimmed)}`
      );
      const data = (await res.json()) as MathlibSearchResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Không thể tra cứu trên kho Mathlib4.');
      }
      setOnlineResult(data);
    } catch (err) {
      setOnlineError(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối tới kho tra cứu Mathlib4 trực tuyến.'
      );
      setOnlineResult(null);
    } finally {
      setOnlineLoading(false);
    }
  }, []);

  // Sync with initialQuery when jumping here from hover card / modal
  useEffect(() => {
    const trimmed = initialQuery.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    setOnlineQuery(trimmed);

    const qLower = trimmed.toLowerCase();
    const hasLocalMatch = glossary.some(
      (item) =>
        item.token.toLowerCase().includes(qLower) ||
        item.vi_name.toLowerCase().includes(qLower)
    );

    if (!hasLocalMatch) {
      setMode('online');
      void runOnlineSearch(trimmed);
    } else {
      setMode('local');
    }
  }, [initialQuery, glossary, runOnlineSearch]);

  const handleSwitchToOnline = (targetQuery?: string) => {
    const nextQ = (targetQuery ?? query).trim() || onlineQuery.trim() || 'Nat.add_succ';
    setMode('online');
    setOnlineQuery(nextQ);
    void runOnlineSearch(nextQ);
  };

  const handleExplainHit = async (hit: MathlibSearchHit) => {
    const key = `${hit.module}::${hit.name}`;
    if (explanations[key]) return;
    setExplainingKey(key);
    setExplainErrors((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });

    try {
      const res = await fetch('/api/mathlib/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: hit.name,
          module: hit.module,
          type: hit.type,
          doc: hit.doc,
        }),
      });
      const data = (await res.json()) as MathlibExplainResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Không thể dịch giải thích tiếng Việt.');
      }
      setExplanations((prev) => ({ ...prev, [key]: data }));
    } catch (err) {
      setExplainErrors((prev) => ({
        ...prev,
        [key]:
          err instanceof Error
            ? err.message
            : 'Không thể dịch giải thích sang tiếng Việt lúc này.',
      }));
    } finally {
      setExplainingKey(null);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return glossary.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.token.toLowerCase().includes(q) ||
        item.vi_name.toLowerCase().includes(q) ||
        item.vi_short_desc.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q)
      );
    });
  }, [glossary, query, category]);

  const symbolCount = glossary.filter((g) => g.category === 'symbol').length;
  const tacticCount = glossary.filter((g) => g.category === 'tactic').length;

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Từ điển Lean 4 &amp; Tra cứu Mathlib4
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl leading-relaxed">
            Kết hợp <strong>Từ điển nội bộ</strong> (bảng thuật ngữ cốt lõi tiếng Việt lưu sẵn cho tra cứu tức thì 0ms khi di chuột) và <strong>Kho chuẩn Mathlib4 trực tuyến</strong> tra cứu trực tiếp hơn 150.000 định lý, lớp kiểu và hàm từ{' '}
            <a
              href="https://loogle.lean-lang.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 hover:underline font-medium"
            >
              Loogle
            </a>{' '}
            &amp;{' '}
            <a
              href="https://leanprover-community.github.io/mathlib4_docs/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 hover:underline font-medium"
            >
              Mathlib4 API Docs
            </a>
            .
          </p>
        </div>

        {/* Mode Switch */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-end shrink-0">
          <button
            type="button"
            onClick={() => setMode('local')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'local'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Từ điển nội bộ ({glossary.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('online');
              if (!onlineResult && !onlineLoading && onlineQuery.trim()) {
                void runOnlineSearch(onlineQuery);
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'online'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Kho chuẩn Mathlib4 (Trực tuyến)</span>
          </button>
        </div>
      </div>

      {mode === 'local' ? (
        <>
          {/* Local Dictionary Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-5 pb-2">
            <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
              <span>{glossary.length} mục từ cốt lõi</span>
              <span aria-hidden="true">·</span>
              <span>{symbolCount} ký hiệu toán học</span>
              <span aria-hidden="true">·</span>
              <span>{tacticCount} chiến thuật (tactic)</span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm ký hiệu, tactic hoặc nghĩa..."
                  className="w-full sm:w-64 pl-9 pr-8 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Xóa từ khóa tìm kiếm"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'all', label: 'Tất cả' },
                    { id: 'symbol', label: 'Ký hiệu' },
                    { id: 'tactic', label: 'Tactic' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategory(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      category === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="py-16 text-center bg-white border border-slate-200 rounded-xl mt-4 px-6">
              <p className="text-sm text-slate-700 font-medium">
                Không có mục từ &ldquo;{query}&rdquo; trong từ điển nội bộ 37 mục cốt lõi.
              </p>
              <p className="text-xs text-slate-500 mt-1.5">
                Bạn có thể tra cứu trực tiếp định lý, hàm hoặc lớp kiểu này trên kho chuẩn Lean 4 / Mathlib4.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => handleSwitchToOnline(query)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Tra &ldquo;{query}&rdquo; trên kho chuẩn Mathlib4</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setCategory('all');
                  }}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Đặt lại bộ lọc
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-4">
              {filtered.map((entry) => (
                <article
                  key={entry.token}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between hover:border-slate-300 transition-colors"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-3 mb-2">
                      <code className="font-mono text-lg font-semibold text-blue-700">
                        {entry.token}
                      </code>
                      <span className="text-xs text-slate-500 whitespace-nowrap">
                        {entry.category === 'symbol' ? 'Ký hiệu toán học' : 'Chiến thuật'}
                      </span>
                    </div>
                    <h2 className="text-sm font-semibold text-slate-900 leading-snug">
                      {entry.vi_name}
                    </h2>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      {entry.vi_short_desc}
                    </p>
                  </div>

                  <div className="mt-3.5 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-medium text-slate-400">
                        Ví dụ trong Lean 4
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSwitchToOnline(entry.token)}
                        className="text-[11px] font-medium text-blue-700 hover:underline cursor-pointer"
                      >
                        Tra Mathlib4 ↗
                      </button>
                    </div>
                    <pre className="font-mono text-xs text-slate-800 bg-slate-50 border border-slate-200/80 rounded-md px-2.5 py-2 whitespace-pre-wrap break-words">
                      {entry.example}
                    </pre>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        /* Online Official Mathlib4 + Loogle Search View */
        <div className="pt-6 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runOnlineSearch(onlineQuery);
              }}
              className="flex flex-col sm:flex-row gap-3"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={onlineQuery}
                  onChange={(e) => setOnlineQuery(e.target.value)}
                  placeholder="Nhập tên định lý, hàm, lớp kiểu (VD: Nat.add_succ, Algebra, sq_nonneg) hoặc mẫu kiểu (_ + _ = _ + _)..."
                  className="w-full pl-10 pr-9 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600"
                />
                {onlineQuery && (
                  <button
                    type="button"
                    onClick={() => setOnlineQuery('')}
                    aria-label="Xóa từ khóa Mathlib4"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={onlineLoading || !onlineQuery.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                {onlineLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang tra Mathlib4...</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-4 h-4" />
                    <span>Tra kho chuẩn</span>
                  </>
                )}
              </button>
            </form>

            {/* Quick Example Queries */}
            <div className="flex flex-wrap items-center gap-2 mt-3.5 text-xs">
              <span className="text-slate-500">Thử nhanh:</span>
              {SAMPLE_MATHLIB_QUERIES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setOnlineQuery(sample);
                    void runOnlineSearch(sample);
                  }}
                  className="font-mono text-[11.5px] px-2.5 py-1 rounded-md bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200/80 transition-colors cursor-pointer"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {onlineError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 text-sm text-red-800">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Không thể tra cứu kho chuẩn trực tuyến</div>
                <p className="text-xs text-red-700 mt-1">{onlineError}</p>
              </div>
            </div>
          )}

          {onlineLoading && (
            <div className="py-16 flex items-center justify-center gap-2.5 text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-blue-700" />
              <span>Đang truy vấn trực tiếp chỉ mục Lean 4 &amp; Mathlib4 từ Loogle...</span>
            </div>
          )}

          {!onlineLoading && onlineResult && (
            <div className="space-y-4">
              {/* Result Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">
                    {onlineResult.count.toLocaleString('vi-VN')} kết quả
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Truy vấn:{' '}
                    <code className="font-mono text-slate-800">
                      {onlineResult.effective_query}
                    </code>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Nguồn: loogle.lean-lang.org</span>
                </div>
                <a
                  href={`https://leanprover-community.github.io/mathlib4_docs/find/?pattern=${encodeURIComponent(
                    onlineResult.query
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                >
                  <span>Mở tìm kiếm trên Mathlib4 API Docs</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              {onlineResult.hits.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
                  <p className="text-sm font-medium text-slate-800">
                    Không tìm thấy khai báo nào khớp với &ldquo;{onlineResult.query}&rdquo; trên Loogle.
                  </p>
                  {onlineResult.error && (
                    <p className="text-xs font-mono text-slate-500 mt-2">
                      {onlineResult.error}
                    </p>
                  )}
                  <p className="text-xs text-slate-500 mt-2">
                    Mẹo: Dùng dấu ngoặc kép như <code className="cm-lean-inline-code">&quot;add_comm&quot;</code> để tìm theo chuỗi con trong tên định lý, hoặc tìm theo kiểu như <code className="cm-lean-inline-code">_ + _ = _ + _</code>.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {onlineResult.hits.map((hit) => {
                    const hitKey = `${hit.module}::${hit.name}`;
                    const exp = explanations[hitKey];
                    const expErr = explainErrors[hitKey];
                    const isExplaining = explainingKey === hitKey;
                    const safeDocsUrl = isSafeHttpsUrl(hit.docs_url) ? hit.docs_url : '#';

                    return (
                      <article
                        key={hitKey}
                        className="bg-white border border-[#d6d3cb] rounded-xl overflow-hidden"
                      >
                        {/* Card Header matching Editorial Mathlib Style */}
                        <div className="px-5 py-3.5 flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h2 className="font-mono text-sm font-bold text-slate-900 break-all">
                              {hit.name}
                            </h2>
                            <div className="font-mono text-xs text-slate-500 mt-0.5 break-all">
                              {hit.module}
                            </div>
                          </div>
                          <span className="cm-lean-doc-badge">
                            {hit.module.startsWith('Init.')
                              ? 'Lean 4 Core'
                              : hit.module.startsWith('Std.')
                                ? 'Std'
                                : 'Mathlib4'}
                          </span>
                        </div>

                        {/* Signature Code Block */}
                        <div className="mx-5 mb-3.5 px-4 py-3 bg-[#f3f6fb] rounded-lg overflow-x-auto">
                          <pre className="font-mono text-[13px] leading-[1.65] text-slate-900 whitespace-pre-wrap break-words m-0">
                            <span className="cm-lean-syn-ident font-semibold">
                              {hit.name}
                            </span>{' '}
                            {hit.type}
                          </pre>
                        </div>

                        {/* Official English Docstring (if present in Mathlib4) */}
                        {hit.doc && (
                          <div className="px-5 pb-3.5 text-xs leading-relaxed text-slate-600">
                            <span className="font-semibold text-slate-700">
                              Tài liệu gốc (Mathlib4):{' '}
                            </span>
                            {hit.doc}
                          </div>
                        )}

                        {/* On-Demand Vietnamese Translation */}
                        {exp && (
                          <div className="mx-5 mb-4 p-4 bg-blue-50/60 border border-blue-200/80 rounded-lg space-y-2.5">
                            <div className="text-xs font-semibold text-blue-900">
                              Giải thích tiếng Việt (Lean4Vi)
                            </div>
                            <p className="text-[13px] font-medium text-slate-900 leading-relaxed m-0">
                              {renderInlineCode(exp.vi_summary)}
                            </p>
                            <p className="text-[13px] text-slate-700 leading-relaxed m-0">
                              {renderInlineCode(exp.vi_detail)}
                            </p>
                            {exp.vi_example && (
                              <pre className="font-mono text-xs text-slate-900 bg-white border border-blue-200/70 rounded-md px-3 py-2 whitespace-pre-wrap break-words m-0">
                                {exp.vi_example}
                              </pre>
                            )}
                          </div>
                        )}

                        {expErr && (
                          <div className="mx-5 mb-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                            {expErr}
                          </div>
                        )}

                        {/* Footer Bar */}
                        <div className="px-5 py-2.5 border-t border-[#eceae4] bg-[#faf9f6] flex flex-wrap items-center justify-between gap-3 text-xs">
                          <button
                            type="button"
                            disabled={isExplaining}
                            onClick={() => void handleExplainHit(hit)}
                            className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            {isExplaining ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                                <span>Đang dịch giải thích tiếng Việt...</span>
                              </>
                            ) : (
                              <>
                                <Languages className="w-3.5 h-3.5 text-blue-700" />
                                <span>
                                  {exp
                                    ? 'Đã có giải thích tiếng Việt'
                                    : 'Dịch giải thích chi tiết bằng tiếng Việt'}
                                </span>
                              </>
                            )}
                          </button>

                          <div className="flex items-center gap-4">
                            <a
                              href={safeDocsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                            >
                              <span>Mathlib4 API Docs</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
