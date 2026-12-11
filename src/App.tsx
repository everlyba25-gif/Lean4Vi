import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  FileText,
  Keyboard,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Trash2,
  X,
} from 'lucide-react';
import { AdminAnalyzeView } from './components/AdminAnalyzeView.tsx';
import { ArchitectureView } from './components/ArchitectureView.tsx';
import { ExplainerPane } from './components/ExplainerPane.tsx';
import { GlossaryView } from './components/GlossaryView.tsx';
import { LeanCodePane } from './components/LeanCodePane.tsx';
import { TraditionalProofPanel } from './components/TraditionalProofPanel.tsx';
import type {
  GlossaryEntry,
  LessonDetail,
  LessonSummary,
  LessonTopic,
  LineRange,
  TranslateProofResponse,
} from './types/lean.ts';
import {
  loadVaultLessons,
  removeVaultLessonByHash,
  upsertVaultLesson,
} from './utils/customLessonVault.ts';

type ActiveTab = 'lessons' | 'glossary' | 'analyze' | 'architecture';
type TopicFilter = 'Tất cả' | LessonTopic;
type RightPaneMode = 'anatomy' | 'traditional';

const TOPIC_FILTERS: TopicFilter[] = [
  'Tất cả',
  'Số học',
  'Tập hợp & Logic',
  'Bất đẳng thức',
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('lessons');
  const [glossary, setGlossary] = useState<GlossaryEntry[]>([]);
  const [glossaryQuery, setGlossaryQuery] = useState('');

  const [lessons, setLessons] = useState<LessonSummary[]>([]);
  const [topicFilter, setTopicFilter] = useState<TopicFilter>('Tất cả');
  const [selectedLessonId, setSelectedLessonId] = useState<number | null>(null);
  const [activeLesson, setActiveLesson] = useState<LessonDetail | null>(null);
  const [activeLine, setActiveLine] = useState<number>(1);
  const [selectedRange, setSelectedRange] = useState<LineRange | null>(null);
  const [rightPaneMode, setRightPaneMode] = useState<RightPaneMode>('anatomy');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [traditionalResult, setTraditionalResult] =
    useState<TranslateProofResponse | null>(null);
  const [translatingProof, setTranslatingProof] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);

  const [loadingLessons, setLoadingLessons] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load static glossary ONCE on app startup (Section 3: GET /api/glossary)
  useEffect(() => {
    fetch('/api/glossary')
      .then((res) => {
        if (!res.ok) throw new Error('Không thể tải từ điển Lean 4.');
        return res.json();
      })
      .then((data: { glossary: GlossaryEntry[] }) => {
        setGlossary(data.glossary ?? []);
      })
      .catch(() => {
        // Non-fatal; glossary remains empty array
      });
  }, []);

  const fetchLessons = useCallback(async (preferredId?: number) => {
    setLoadingLessons(true);
    setError(null);
    try {
      const res = await fetch('/api/lessons');
      if (!res.ok) throw new Error('Không thể tải danh sách bài học.');
      const data = (await res.json()) as { lessons: LessonSummary[] };
      let list = data.lessons ?? [];

      // Auto-restore custom lessons from browser vault if Cloud Run container restarted & wiped ephemeral SQLite
      const vaulted = loadVaultLessons();
      if (vaulted.length > 0) {
        const serverHashes = new Set(list.map((l) => l.code_hash));
        const missing = vaulted.filter((v) => !serverHashes.has(v.code_hash));
        if (missing.length > 0) {
          try {
            const restoreRes = await fetch('/api/lessons/restore', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ lessons: missing }),
            });
            if (restoreRes.ok) {
              const restoredData = (await restoreRes.json()) as {
                lessons: LessonSummary[];
              };
              if (Array.isArray(restoredData.lessons)) {
                list = restoredData.lessons;
              }
            }
          } catch {
            // Keep existing server list if restore fails
          }
        }
      }

      setLessons(list);

      if (preferredId && list.some((l) => l.id === preferredId)) {
        setSelectedLessonId(preferredId);
      } else if (list.length > 0) {
        setSelectedLessonId((prev) =>
          prev && list.some((l) => l.id === prev) ? prev : list[0].id
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối máy chủ.');
    } finally {
      setLoadingLessons(false);
    }
  }, []);

  useEffect(() => {
    fetchLessons();
  }, [fetchLessons]);

  // Fetch full lesson + line_annotations in ONE single network request (GET /api/lessons/:id)
  useEffect(() => {
    if (!selectedLessonId) return;
    let cancelled = false;
    setLoadingDetail(true);
    setError(null);
    setSelectedRange(null);
    setTraditionalResult(null);
    setTranslateError(null);
    setRightPaneMode('anatomy');

    fetch(`/api/lessons/${selectedLessonId}`)
      .then((res) => {
        if (!res.ok) throw new Error('Không thể tải nội dung bài học.');
        return res.json();
      })
      .then((data: { lesson: LessonDetail }) => {
        if (cancelled) return;
        setActiveLesson(data.lesson);
        if (!data.lesson.is_builtin) {
          upsertVaultLesson(data.lesson);
        }
        const firstStep = data.lesson.line_annotations.find((a) => a.has_state_change);
        setActiveLine(firstStep ? firstStep.line_num : 1);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Lỗi tải bài học.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLessonId]);

  const filteredLessons = useMemo(() => {
    if (topicFilter === 'Tất cả') return lessons;
    return lessons.filter((l) => l.topic === topicFilter);
  }, [lessons, topicFilter]);

  const stepLines = useMemo(() => {
    if (!activeLesson) return [];
    return activeLesson.line_annotations
      .filter((a) => a.has_state_change)
      .map((a) => a.line_num);
  }, [activeLesson]);

  const activeAnnotation = useMemo(() => {
    if (!activeLesson) return null;
    return (
      activeLesson.line_annotations.find((a) => a.line_num === activeLine) ??
      activeLesson.line_annotations[0] ??
      null
    );
  }, [activeLesson, activeLine]);

  const handleTriggerTranslate = useCallback(
    async (range: LineRange, forceRefresh = false) => {
      if (!activeLesson) return;
      setSelectedRange(range);
      setRightPaneMode('traditional');
      setTranslatingProof(true);
      setTranslateError(null);

      try {
        const res = await fetch(`/api/lessons/${activeLesson.id}/translate-proof`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            start_line: range.startLine,
            end_line: range.endLine,
            force_refresh: forceRefresh,
          }),
        });
        const rawText = await res.text();
        let data: (TranslateProofResponse & { error?: string }) | null = null;
        try {
          data = JSON.parse(rawText) as TranslateProofResponse & { error?: string };
        } catch {
          throw new Error(
            `Máy chủ diễn giải quá thời gian chờ hoặc tạm gián đoạn (HTTP ${res.status}). Hãy thử chọn đoạn ngắn hơn hoặc bấm thử lại.`
          );
        }
        if (!res.ok) {
          throw new Error(data.error || `Không thể diễn giải đoạn mã (HTTP ${res.status}).`);
        }
        setTraditionalResult(data);
      } catch (err) {
        setTranslateError(
          err instanceof Error ? err.message : 'Đã xảy ra lỗi khi diễn giải bài toán.'
        );
      } finally {
        setTranslatingProof(false);
      }
    },
    [activeLesson]
  );

  const handleInspectTokenInGlossary = useCallback((token: string) => {
    setGlossaryQuery(token);
    setActiveTab('glossary');
  }, []);

  const handleLessonSaved = useCallback(
    async (lesson: LessonDetail) => {
      upsertVaultLesson(lesson);
      setTopicFilter('Tất cả');
      await fetchLessons(lesson.id);
    },
    [fetchLessons]
  );

  const handleOpenLesson = useCallback(
    async (lessonId: number) => {
      setTopicFilter('Tất cả');
      await fetchLessons(lessonId);
      setActiveTab('lessons');
    },
    [fetchLessons]
  );

  const handleDeleteCustomLesson = useCallback(
    async (item: LessonSummary, e: React.MouseEvent) => {
      e.stopPropagation();
      try {
        const res = await fetch(`/api/admin/lessons/${item.id}`, { method: 'DELETE' });
        if (!res.ok) return;
        removeVaultLessonByHash(item.code_hash);
        await fetchLessons();
      } catch {
        // Ignore transient failure
      }
    },
    [fetchLessons]
  );

  const handleSelectLine = useCallback((lineNum: number) => {
    setActiveLine(lineNum);
  }, []);

  const handleHighlightStepLines = useCallback((range: LineRange) => {
    setSelectedRange(range);
    setActiveLine(range.startLine);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: Exactly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('lessons')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Lean4Vi
        </button>

        {/* Zone 2: 4 concise single-line text navigation links */}
        <nav
          aria-label="Điều hướng chính"
          className="flex items-center gap-6 text-sm font-medium overflow-x-auto"
        >
          {(
            [
              { id: 'lessons', label: 'Bài học' },
              { id: 'glossary', label: 'Từ điển' },
              { id: 'analyze', label: 'Phân tích' },
              { id: 'architecture', label: 'Kiến trúc LSP' },
            ] as const
          ).map((nav) => {
            const isActive = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => {
                  if (nav.id === 'glossary') setGlossaryQuery('');
                  if (nav.id === 'lessons') fetchLessons();
                  setActiveTab(nav.id);
                }}
                className={`relative py-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-blue-700 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {nav.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-700 rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA button */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('analyze')}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Nạp bài .lean
          </button>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 flex flex-col min-h-0">
        {activeTab === 'lessons' && (
          <div className="flex-1 flex flex-col lg:flex-row min-h-[calc(100vh-3.5rem)]">
            {/* Collapsible Lesson Selector Rail */}
            {sidebarOpen && (
              <aside className="w-full lg:w-72 xl:w-80 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
                <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Sách bài tập Lean 4
                    </h2>
                    <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {filteredLessons.length} bài học · Tiền xử lý SQLite
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    aria-label="Thu gọn danh sách bài học"
                    className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    <PanelLeftClose className="w-4 h-4" />
                  </button>
                </div>

                {/* Interactive Topic Filter Buttons */}
                <div className="px-3 py-2.5 border-b border-slate-100 flex flex-wrap gap-1">
                  {TOPIC_FILTERS.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setTopicFilter(topic)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        topicFilter === topic
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {topic}
                    </button>
                  ))}
                </div>

                {/* Lesson List */}
                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 max-h-64 lg:max-h-[calc(100vh-11.5rem)]">
                  {loadingLessons ? (
                    <div className="p-6 flex items-center justify-center gap-2 text-xs text-slate-500">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang tải bài học...</span>
                    </div>
                  ) : filteredLessons.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      Chưa có bài học nào trong chủ đề này.
                    </div>
                  ) : (
                    filteredLessons.map((item) => {
                      const isSelected = item.id === selectedLessonId;
                      return (
                        <div
                          key={item.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedLessonId(item.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedLessonId(item.id);
                            }
                          }}
                          className={`w-full text-left px-4 py-3 transition-colors cursor-pointer group ${
                            isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div
                              className={`text-xs font-semibold leading-snug ${
                                isSelected ? 'text-blue-800' : 'text-slate-900'
                              }`}
                            >
                              {item.title}
                            </div>
                            {!item.is_builtin && (
                              <button
                                type="button"
                                onClick={(e) => handleDeleteCustomLesson(item, e)}
                                title="Xóa bài học tự nạp"
                                aria-label="Xóa bài học tự nạp"
                                className="p-1 text-slate-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 mt-1 tabular-nums">
                            {!item.is_builtin && (
                              <>
                                <span className="font-semibold text-blue-700">Bài mới</span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span>{item.topic}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.difficulty}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.step_count} bước</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </aside>
            )}

            {/* Synchronized 2-Column Proof Anatomy Split */}
            <div className="flex-1 flex flex-col min-w-0">
              {/* Lesson Header Bar */}
              <div className="bg-white border-b border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  {!sidebarOpen && (
                    <button
                      type="button"
                      onClick={() => setSidebarOpen(true)}
                      aria-label="Mở danh sách bài học"
                      className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
                    >
                      <PanelLeftOpen className="w-4 h-4" />
                    </button>
                  )}
                  <div className="min-w-0">
                    <h1 className="text-base font-bold text-slate-900 truncate">
                      {activeLesson?.title ?? 'Đang tải bài học...'}
                    </h1>
                    {activeLesson && (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5 tabular-nums">
                        <span>{activeLesson.topic}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeLesson.difficulty}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeLesson.step_count} bước biến đổi trạng thái</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          SHA-256: {activeLesson.code_hash.slice(0, 10)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="hidden xl:flex items-center gap-4 text-xs text-slate-500 shrink-0">
                  <span className="inline-flex items-center gap-1.5">
                    <Keyboard className="w-3.5 h-3.5 text-slate-400" />
                    <span>Kéo bôi đen / Shift+Click để diễn giải bài toán</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                    <span>Di chuột ký hiệu để tra 0ms</span>
                  </span>
                </div>
              </div>

              {error ? (
                <div className="p-8 flex items-center justify-center">
                  <div className="max-w-md bg-white border border-red-200 rounded-xl p-5 flex items-start gap-3 text-sm text-red-800">
                    <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Không thể tải dữ liệu</div>
                      <p className="text-xs text-red-700 mt-1">{error}</p>
                      <button
                        type="button"
                        onClick={() => fetchLessons()}
                        className="mt-3 px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md"
                      >
                        Thử lại
                      </button>
                    </div>
                  </div>
                </div>
              ) : loadingDetail || !activeLesson ? (
                <div className="flex-1 flex items-center justify-center gap-2 text-sm text-slate-500 p-10">
                  <Loader2 className="w-5 h-5 animate-spin text-blue-700" />
                  <span>Đang mở bài học từ SQLite...</span>
                </div>
              ) : (
                <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
                  {/* Left Column: CodeMirror 6 Read-only Code Pane */}
                  <div className="lg:col-span-5 xl:col-span-5 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 bg-white min-h-[360px] lg:max-h-[calc(100vh-7.75rem)]">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-700">
                        Mã nguồn Lean 4 (Chỉ đọc)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const fullRange = {
                            startLine: 1,
                            endLine: activeLesson.line_annotations.length,
                          };
                          setSelectedRange(fullRange);
                        }}
                        className="text-xs font-medium text-blue-700 hover:text-blue-900 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Chọn toàn bài
                      </button>
                    </div>

                    <div className="flex-1 min-h-0 overflow-hidden">
                      <LeanCodePane
                        code={activeLesson.raw_code}
                        activeLine={activeLine}
                        selectedRange={selectedRange}
                        stepLines={stepLines}
                        annotations={activeLesson.line_annotations}
                        glossary={glossary}
                        onSelectLine={handleSelectLine}
                        onSelectRange={setSelectedRange}
                        onInspectTokenInGlossary={handleInspectTokenInGlossary}
                      />
                    </div>

                    {/* Multi-line Selection Action Bar */}
                    <div
                      className={`px-4 py-2.5 border-t flex flex-wrap items-center justify-between gap-2.5 transition-colors ${
                        selectedRange
                          ? 'bg-indigo-50/90 border-indigo-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      {selectedRange ? (
                        <>
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-semibold text-indigo-950 tabular-nums whitespace-nowrap">
                              Đã chọn dòng {selectedRange.startLine}
                              {selectedRange.endLine > selectedRange.startLine
                                ? `–${selectedRange.endLine}`
                                : ''}{' '}
                              ({selectedRange.endLine - selectedRange.startLine + 1} dòng)
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedRange(null)}
                              aria-label="Bỏ chọn vùng mã"
                              className="p-1 text-indigo-700 hover:text-indigo-950 rounded"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            disabled={translatingProof}
                            onClick={() => handleTriggerTranslate(selectedRange)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {translatingProof ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Đang diễn giải...</span>
                              </>
                            ) : (
                              <>
                                <FileText className="w-3.5 h-3.5" />
                                <span>Diễn giải thành bài giải toán</span>
                              </>
                            )}
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="text-xs text-slate-500">
                            Kéo bôi đen nhiều dòng hoặc <strong>Shift+Click</strong> để đánh dấu đoạn cần viết thành bài làm toán.
                          </span>
                          <button
                            type="button"
                            disabled={translatingProof}
                            onClick={() =>
                              handleTriggerTranslate({
                                startLine: 1,
                                endLine: activeLesson.line_annotations.length,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-blue-700" />
                            <span>Diễn giải cả bài</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Synchronized Explainer & Traditional Math Proof Modes */}
                  <div className="lg:col-span-7 xl:col-span-7 flex flex-col min-h-0 lg:max-h-[calc(100vh-7.75rem)] bg-slate-50/60 overflow-hidden">
                    {/* Right Pane Mode Switcher */}
                    <div className="px-5 py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
                      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setRightPaneMode('anatomy')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            rightPaneMode === 'anatomy'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Giải phẫu từng dòng
                        </button>
                        <button
                          type="button"
                          onClick={() => setRightPaneMode('traditional')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            rightPaneMode === 'traditional'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Bài giải toán truyền thống
                        </button>
                      </div>

                      {rightPaneMode === 'traditional' && selectedRange && (
                        <span className="text-xs text-slate-500 tabular-nums hidden sm:inline">
                          Vùng đánh dấu: Dòng {selectedRange.startLine}–{selectedRange.endLine}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto">
                      {rightPaneMode === 'anatomy' ? (
                        <ExplainerPane
                          annotation={activeAnnotation}
                          totalLines={activeLesson.line_annotations.length}
                          stepLines={stepLines}
                          onSelectLine={handleSelectLine}
                          onInspectTokenInGlossary={handleInspectTokenInGlossary}
                        />
                      ) : (
                        <TraditionalProofPanel
                          selectedRange={selectedRange}
                          totalLines={activeLesson.line_annotations.length}
                          result={traditionalResult}
                          loading={translatingProof}
                          error={translateError}
                          onTriggerTranslate={handleTriggerTranslate}
                          onHighlightStepLines={handleHighlightStepLines}
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'glossary' && (
          <GlossaryView
            key={glossaryQuery}
            glossary={glossary}
            initialQuery={glossaryQuery}
          />
        )}

        {activeTab === 'analyze' && (
          <AdminAnalyzeView
            onLessonSaved={handleLessonSaved}
            onOpenLesson={handleOpenLesson}
          />
        )}

        {activeTab === 'architecture' && <ArchitectureView />}
      </main>
    </div>
  );
}
