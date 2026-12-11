import { useEffect, useMemo, useRef, useState } from 'react';
import {
  HighlightStyle,
  StreamLanguage,
  syntaxHighlighting,
} from '@codemirror/language';
import {
  EditorState,
  RangeSetBuilder,
  StateEffect,
  StateField,
} from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  GutterMarker,
  gutter,
  hoverTooltip,
  keymap,
  lineNumbers,
  tooltips,
  type Tooltip,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { BookOpen, Check, Copy, ExternalLink, Globe, Loader2, X } from 'lucide-react';
import {
  RICH_HOVER_CATALOG,
  buildRichDocFromGlossary,
  buildRichDocFromHoverItem,
  type RichHoverDoc,
} from '../data/leanHoverCatalog.ts';
import type {
  GlossaryEntry,
  HoverSymbolInfo,
  LineAnnotation,
  LineRange,
  MathlibSearchResponse,
} from '../types/lean.ts';

interface LeanCodePaneProps {
  code: string;
  activeLine: number;
  selectedRange: LineRange | null;
  stepLines: number[];
  annotations: LineAnnotation[];
  glossary: GlossaryEntry[];
  onSelectLine: (lineNum: number) => void;
  onSelectRange: (range: LineRange | null) => void;
  onInspectTokenInGlossary?: (token: string) => void;
}

const LEAN_KEYWORDS = new Set([
  'theorem',
  'lemma',
  'example',
  'def',
  'structure',
  'inductive',
  'class',
  'instance',
  'where',
  'with',
  'extends',
  'protected',
  'import',
  'open',
  'namespace',
  'section',
  'end',
  'variable',
  'universe',
  'at',
  'in',
  'let',
  'match',
  'fun',
  'if',
  'then',
  'else',
  'tactic',
  'notation',
]);

const LEAN_TACTICS = new Set([
  'by',
  'intro',
  'intros',
  'rintro',
  'rw',
  'simp',
  'exact',
  'apply',
  'rfl',
  'induction',
  'cases',
  'constructor',
  'rcases',
  'obtain',
  'have',
  'linarith',
  'nlinarith',
  'ring',
  'omega',
  'calc',
  'use',
  'left',
  'right',
  'sorry',
  'assumption',
  'contradiction',
]);

const LEAN_TYPES = new Set([
  'Prop',
  'Type',
  'Sort',
  'Nat',
  'Int',
  'Real',
  'Set',
  'False',
  'True',
  'CommRing',
  'CommSemiring',
  'Semiring',
  'LinearOrderedRing',
  'LinearOrderedField',
  'AddCommMonoid',
  'LE',
  'Iff',
  'And',
  'Or',
  'Not',
  'Exists',
  'Membership',
  'HasSubset',
  'Inter',
  'Union',
  'SDiff',
]);

const lean4Language = StreamLanguage.define<{ inBlockComment: boolean }>({
  startState() {
    return { inBlockComment: false };
  },
  token(stream, state) {
    if (state.inBlockComment) {
      if (stream.match('-/')) {
        state.inBlockComment = false;
      } else {
        stream.next();
      }
      return 'comment';
    }

    if (stream.eatSpace()) return null;

    if (stream.match('--')) {
      stream.skipToEnd();
      return 'comment';
    }

    if (stream.match('/-')) {
      state.inBlockComment = true;
      return 'comment';
    }

    if (stream.match(/^"([^"\\]|\\.)*"/)) {
      return 'string';
    }

    if (
      stream.match(/^(?:⊢|∀|∃|→|↔|∧|∨|¬|≤|≥|≠|∈|∉|⊆|∩|∪|∖|ℕ|ℤ|ℝ|ℚ|⟨|⟩|:=|=>|·)/)
    ) {
      return 'operator';
    }

    if (stream.match(/^[0-9]+/)) {
      return 'number';
    }

    if (stream.match(/^[A-Za-z_][A-Za-z0-9_'.]*/)) {
      const word = stream.current();
      if (LEAN_KEYWORDS.has(word)) return 'keyword';
      if (LEAN_TACTICS.has(word)) return 'function';
      if (LEAN_TYPES.has(word)) return 'typeName';
      if (word.includes('.')) return 'variableName.special';
      return 'variableName';
    }

    stream.next();
    return null;
  },
});

const lean4HighlightStyle = HighlightStyle.define([
  { tag: tags.comment, color: '#64748b', fontStyle: 'italic' },
  { tag: tags.keyword, color: '#1d4ed8', fontWeight: '600' },
  { tag: tags.function(tags.variableName), color: '#0f766e', fontWeight: '600' },
  { tag: tags.operator, color: '#7c3aed', fontWeight: '600' },
  { tag: tags.typeName, color: '#0369a1', fontWeight: '500' },
  { tag: tags.number, color: '#b45309' },
  { tag: tags.string, color: '#047857' },
  { tag: tags.special(tags.variableName), color: '#4338ca' },
]);

const setHighlightStateEffect = StateEffect.define<{
  activeLine: number;
  selectedRange: LineRange | null;
}>();

class StepDotMarker extends GutterMarker {
  private readonly isActive: boolean;

  constructor(isActive: boolean) {
    super();
    this.isActive = isActive;
  }

  toDOM() {
    const dot = document.createElement('span');
    dot.className = this.isActive
      ? 'cm-lean-step-dot-active'
      : 'cm-lean-step-dot';
    dot.title = 'Dòng này làm thay đổi trạng thái chứng minh';
    return dot;
  }

  eq(other: StepDotMarker) {
    return this.isActive === other.isActive;
  }
}

const activeLineDeco = Decoration.line({ class: 'cm-lean-active-line' });
const selectedRangeDeco = Decoration.line({ class: 'cm-lean-selected-range' });

interface HighlightState {
  activeLine: number;
  selectedRange: LineRange | null;
}

function createHighlightField(initial: HighlightState) {
  return StateField.define<HighlightState>({
    create() {
      return initial;
    },
    update(val, tr) {
      for (const eff of tr.effects) {
        if (eff.is(setHighlightStateEffect)) return eff.value;
      }
      return val;
    },
    provide: (field) =>
      EditorView.decorations.compute([field], (state): DecorationSet => {
        const { activeLine, selectedRange } = state.field(field);
        const builder = new RangeSetBuilder<Decoration>();

        if (selectedRange) {
          const start = Math.max(1, Math.min(state.doc.lines, selectedRange.startLine));
          const end = Math.max(start, Math.min(state.doc.lines, selectedRange.endLine));
          for (let ln = start; ln <= end; ln++) {
            const line = state.doc.line(ln);
            builder.add(line.from, line.from, selectedRangeDeco);
          }
          return builder.finish();
        }

        if (activeLine >= 1 && activeLine <= state.doc.lines) {
          const line = state.doc.line(activeLine);
          builder.add(line.from, line.from, activeLineDeco);
        }
        return builder.finish();
      }),
  });
}

// =========================================================================
// Safe Syntax Tokenizer & Rich Inline Prose Parser (Zero innerHTML)
// =========================================================================

type SynTokenKind = 'plain' | 'kw' | 'type' | 'op' | 'comment' | 'ident';

interface SynToken {
  text: string;
  kind: SynTokenKind;
}

const DOC_SNIPPET_TOKEN_RE =
  /(\/--[\s\S]*?-\/|--[^\n]*|:=|=>|⊢|∀|∃|→|↔|∧|∨|¬|≤|≥|≠|∈|∉|⊆|∩|∪|∖|⟨|⟩|⇝|≡|·|ℕ|ℤ|ℝ|ℚ|\b[A-Za-z_][A-Za-z0-9_'.]*\b)/g;

function tokenizeLeanSnippet(code: string): SynToken[] {
  const tokens: SynToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  DOC_SNIPPET_TOKEN_RE.lastIndex = 0;

  while ((match = DOC_SNIPPET_TOKEN_RE.exec(code)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ text: code.slice(lastIndex, match.index), kind: 'plain' });
    }
    const text = match[0];
    let kind: SynTokenKind = 'plain';

    if (text.startsWith('/--') || text.startsWith('--')) {
      kind = 'comment';
    } else if (/^(?:ℕ|ℤ|ℝ|ℚ)$/.test(text)) {
      kind = 'type';
    } else if (/^(?::=|=>|⊢|∀|∃|→|↔|∧|∨|¬|≤|≥|≠|∈|∉|⊆|∩|∪|∖|⟨|⟩|⇝|≡|·)$/.test(text)) {
      kind = 'op';
    } else if (LEAN_KEYWORDS.has(text)) {
      kind = 'kw';
    } else if (LEAN_TYPES.has(text)) {
      kind = 'type';
    } else if (LEAN_TACTICS.has(text) || text.includes('.')) {
      kind = 'ident';
    } else {
      kind = 'plain';
    }

    tokens.push({ text, kind });
    lastIndex = match.index + text.length;
  }

  if (lastIndex < code.length) {
    tokens.push({ text: code.slice(lastIndex), kind: 'plain' });
  }
  return tokens;
}

const SYN_CLASS_MAP: Record<SynTokenKind, string | null> = {
  plain: null,
  kw: 'cm-lean-syn-kw',
  type: 'cm-lean-syn-type',
  op: 'cm-lean-syn-op',
  comment: 'cm-lean-syn-comment',
  ident: 'cm-lean-syn-ident',
};

function renderSyntaxHighlightedLeanDom(container: HTMLElement, code: string): void {
  const tokens = tokenizeLeanSnippet(code);
  for (const tok of tokens) {
    const cls = SYN_CLASS_MAP[tok.kind];
    if (cls) {
      const span = document.createElement('span');
      span.className = cls;
      span.textContent = tok.text;
      container.appendChild(span);
    } else {
      container.appendChild(document.createTextNode(tok.text));
    }
  }
}

type InlineSegment =
  | { type: 'text'; value: string }
  | { type: 'code'; value: string }
  | { type: 'bold'; value: string };

function parseRichInline(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith('`') && raw.endsWith('`')) {
      segments.push({ type: 'code', value: raw.slice(1, -1) });
    } else if (raw.startsWith('**') && raw.endsWith('**')) {
      segments.push({ type: 'bold', value: raw.slice(2, -2) });
    }
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }
  return segments;
}

function renderFormattedParagraphDom(pEl: HTMLElement, text: string): void {
  const segments = parseRichInline(text);
  for (const seg of segments) {
    if (seg.type === 'code') {
      const codeEl = document.createElement('code');
      codeEl.className = 'cm-lean-inline-code';
      codeEl.textContent = seg.value;
      pEl.appendChild(codeEl);
    } else if (seg.type === 'bold') {
      const strongEl = document.createElement('strong');
      strongEl.textContent = seg.value;
      pEl.appendChild(strongEl);
    } else {
      pEl.appendChild(document.createTextNode(seg.value));
    }
  }
}

function buildRichDocTooltipDom(
  doc: RichHoverDoc,
  onInspectFull: (d: RichHoverDoc) => void,
  onOpenGlossary?: (query: string) => void
): HTMLElement {
  const card = document.createElement('div');
  card.className = 'cm-lean-doc-card';

  // 1. Header: qualified name + module path on left, subtle badge on right
  const header = document.createElement('div');
  header.className = 'cm-lean-doc-header';

  const titleGroup = document.createElement('div');
  titleGroup.className = 'cm-lean-doc-title-group';

  const qualifiedEl = document.createElement('div');
  qualifiedEl.className = 'cm-lean-doc-qualified';
  qualifiedEl.textContent = doc.qualifiedName;

  const moduleEl = document.createElement('div');
  moduleEl.className = 'cm-lean-doc-module';
  moduleEl.textContent = doc.modulePath;

  titleGroup.appendChild(qualifiedEl);
  titleGroup.appendChild(moduleEl);

  const badgeEl = document.createElement('span');
  badgeEl.className = 'cm-lean-doc-badge';
  badgeEl.textContent = doc.badge;

  header.appendChild(titleGroup);
  header.appendChild(badgeEl);
  card.appendChild(header);

  // 2. Syntax-highlighted Lean 4 code block
  if (doc.codeBlock) {
    const codeBox = document.createElement('div');
    codeBox.className = 'cm-lean-doc-code';
    renderSyntaxHighlightedLeanDom(codeBox, doc.codeBlock);
    card.appendChild(codeBox);
  }

  // 3. Multi-paragraph Vietnamese explanation with inline monospace code pills
  if (doc.paragraphs.length > 0) {
    const body = document.createElement('div');
    body.className = 'cm-lean-doc-body';
    for (const paraText of doc.paragraphs) {
      const p = document.createElement('p');
      p.className = 'cm-lean-doc-para';
      renderFormattedParagraphDom(p, paraText);
      body.appendChild(p);
    }
    card.appendChild(body);
  }

  // 4. Footer bar with inspect action & glossary link
  const footer = document.createElement('div');
  footer.className = 'cm-lean-doc-footer';

  const inspectBtn = document.createElement('button');
  inspectBtn.type = 'button';
  inspectBtn.className = 'cm-lean-doc-action';
  inspectBtn.textContent = 'Nhấn để xem định nghĩa đầy đủ';
  inspectBtn.addEventListener('mousedown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    onInspectFull(doc);
  });
  footer.appendChild(inspectBtn);

  if (onOpenGlossary) {
    const glossaryBtn = document.createElement('button');
    glossaryBtn.type = 'button';
    glossaryBtn.className = 'cm-lean-doc-link';
    glossaryBtn.textContent = 'Tra từ điển ↗';
    glossaryBtn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onOpenGlossary(doc.glossaryQuery ?? doc.token);
    });
    footer.appendChild(glossaryBtn);
  }

  card.appendChild(footer);
  return card;
}

// =========================================================================
// Token Detection & Rich Doc Resolution
// =========================================================================

interface HoverLookupResult {
  doc: RichHoverDoc;
  from: number;
  to: number;
}

function extractWordAt(
  docText: string,
  pos: number,
  includeDot: boolean
): { word: string; from: number; to: number } | null {
  const regex = includeDot ? /[A-Za-z0-9_'.]/ : /[A-Za-z0-9_']/;
  if (pos < 0 || pos >= docText.length || !regex.test(docText[pos])) return null;
  let start = pos;
  let end = pos + 1;
  while (start > 0 && regex.test(docText[start - 1])) start--;
  while (end < docText.length && regex.test(docText[end])) end++;
  const word = docText.slice(start, end).replace(/^\.+|\.+$/g, '');
  if (!word) return null;
  return { word, from: start, to: end };
}

function resolveWordDoc(
  token: string,
  lineHoverMap: Map<string, HoverSymbolInfo> | undefined,
  globalHoverMap: Map<string, HoverSymbolInfo>,
  glossaryMap: Map<string, GlossaryEntry>
): RichHoverDoc | null {
  const glossaryEntry = glossaryMap.get(token);

  const fromLine = lineHoverMap?.get(token);
  if (fromLine) {
    return buildRichDocFromHoverItem(fromLine, glossaryEntry);
  }

  const fromGlobal = globalHoverMap.get(token);
  if (fromGlobal) {
    return buildRichDocFromHoverItem(fromGlobal, glossaryEntry);
  }

  if (RICH_HOVER_CATALOG[token]) {
    return RICH_HOVER_CATALOG[token];
  }

  if (token === 'intros' && RICH_HOVER_CATALOG.intro) {
    return RICH_HOVER_CATALOG.intro;
  }

  if (glossaryEntry) {
    return buildRichDocFromGlossary(glossaryEntry);
  }

  return null;
}

function lookupHoverAtPos(
  view: EditorView,
  pos: number,
  side: number,
  glossaryMap: Map<string, GlossaryEntry>,
  hoverByLine: Map<number, Map<string, HoverSymbolInfo>>,
  globalHoverMap: Map<string, HoverSymbolInfo>
): HoverLookupResult | null {
  const docText = view.state.doc.toString();
  if (!docText) return null;

  const lineObj = view.state.doc.lineAt(Math.min(pos, docText.length));
  const commentIdx = lineObj.text.indexOf('--');
  if (commentIdx !== -1 && pos - lineObj.from >= commentIdx) {
    return null;
  }

  // Probe both pos and pos - 1 (CodeMirror passes pos after a 1-char Unicode glyph when side < 0)
  const candidatePositions = side < 0 ? [pos - 1, pos] : [pos, pos - 1];
  const lineHoverMap = hoverByLine.get(lineObj.number);

  for (const p of candidatePositions) {
    if (p < 0 || p >= docText.length) continue;

    // 1. Check dotted identifiers first (e.g., Nat.add_succ, Or.inl, Set.mem_inter)
    const dotted = extractWordAt(docText, p, true);
    if (dotted && dotted.word.includes('.')) {
      const doc = resolveWordDoc(dotted.word, lineHoverMap, globalHoverMap, glossaryMap);
      if (doc) return { doc, from: dotted.from, to: dotted.to };
    }

    // 2. Check plain word identifiers/tactics/keywords/theorems
    const plain = extractWordAt(docText, p, false);
    if (plain) {
      const doc = resolveWordDoc(plain.word, lineHoverMap, globalHoverMap, glossaryMap);
      if (doc) return { doc, from: plain.from, to: plain.to };
    }

    // 3. Check 2-char operators like :=
    const twoChar = docText.slice(p, p + 2);
    const twoDoc = resolveWordDoc(twoChar, lineHoverMap, globalHoverMap, glossaryMap);
    if (twoDoc) return { doc: twoDoc, from: p, to: p + 2 };

    if (p > 0) {
      const prevTwo = docText.slice(p - 1, p + 1);
      const prevTwoDoc = resolveWordDoc(prevTwo, lineHoverMap, globalHoverMap, glossaryMap);
      if (prevTwoDoc) return { doc: prevTwoDoc, from: p - 1, to: p + 1 };
    }

    // 4. Check 1-char Unicode mathematical symbols (∀, ∃, →, ↔, ∧, ∨, ¬, ℕ, ℤ, ℝ, ≤, ∈, ⊆, ∩, ∪, ∖, ⊢, ⟨, ⟩, ·)
    const oneChar = docText[p];
    const oneDoc = resolveWordDoc(oneChar, lineHoverMap, globalHoverMap, glossaryMap);
    if (oneDoc) return { doc: oneDoc, from: p, to: p + 1 };
  }

  return null;
}

// =========================================================================
// React Subcomponents for Full Definition Inspection Modal
// =========================================================================

function LeanSyntaxBlock({ code }: { code: string }) {
  const tokens = useMemo(() => tokenizeLeanSnippet(code), [code]);
  return (
    <pre className="font-mono text-[13px] leading-[1.7] text-slate-900 whitespace-pre-wrap break-words m-0">
      {tokens.map((tok, i) => {
        const cls = SYN_CLASS_MAP[tok.kind];
        return cls ? (
          <span key={i} className={cls}>
            {tok.text}
          </span>
        ) : (
          <span key={i}>{tok.text}</span>
        );
      })}
    </pre>
  );
}

function RichInlineParagraph({ text }: { text: string }) {
  const segments = useMemo(() => parseRichInline(text), [text]);
  return (
    <p className="text-[14px] leading-relaxed text-slate-700 m-0">
      {segments.map((seg, i) => {
        if (seg.type === 'code') {
          return (
            <code key={i} className="cm-lean-inline-code">
              {seg.value}
            </code>
          );
        }
        if (seg.type === 'bold') {
          return (
            <strong key={i} className="font-semibold text-slate-900">
              {seg.value}
            </strong>
          );
        }
        return <span key={i}>{seg.value}</span>;
      })}
    </p>
  );
}

interface FullDefinitionModalProps {
  doc: RichHoverDoc;
  onClose: () => void;
  onOpenGlossary?: (query: string) => void;
}

function deriveMathlibLookupQuery(doc: RichHoverDoc): string {
  // Prefer clean Lean identifier for Loogle search (e.g., Nat.add_succ, sq_nonneg, Or.inl, Init.Core.Iff -> Iff)
  if (/^[A-Za-z_][A-Za-z0-9_.']*$/.test(doc.token)) {
    return doc.token;
  }
  const parts = doc.qualifiedName.split('.');
  const last = parts[parts.length - 1];
  if (last && /^[A-Za-z_][A-Za-z0-9_']*$/.test(last)) {
    return last;
  }
  return doc.token;
}

function buildOfficialMathlibSearchUrl(query: string): string {
  return `https://leanprover-community.github.io/mathlib4_docs/find/?pattern=${encodeURIComponent(query)}`;
}

function isSafeExternalHttps(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

function FullDefinitionModal({
  doc,
  onClose,
  onOpenGlossary,
}: FullDefinitionModalProps) {
  const [copied, setCopied] = useState(false);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveResult, setLiveResult] = useState<MathlibSearchResponse | null>(null);

  const mathlibQuery = useMemo(() => deriveMathlibLookupQuery(doc), [doc]);
  const officialSearchUrl = useMemo(
    () => buildOfficialMathlibSearchUrl(mathlibQuery),
    [mathlibQuery]
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(doc.codeBlock);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleFetchLiveMathlib = async () => {
    setLiveLoading(true);
    setLiveError(null);
    try {
      const res = await fetch(
        `/api/mathlib/search?q=${encodeURIComponent(mathlibQuery)}`
      );
      const data = (await res.json()) as MathlibSearchResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Không thể tra cứu trên kho Mathlib4.');
      }
      setLiveResult(data);
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối tới kho tra cứu Mathlib4.'
      );
    } finally {
      setLiveLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lean-doc-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[86vh] bg-white border border-[#d6d3cb] rounded-xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Editorial Modal Header */}
        <div className="px-6 py-4 border-b border-[#eceae4] bg-[#faf9f6] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="lean-doc-modal-title"
                className="font-mono text-base font-bold text-slate-900 break-all"
              >
                {doc.qualifiedName}
              </h2>
              <span className="cm-lean-doc-badge">{doc.badge}</span>
            </div>
            <p className="font-mono text-xs text-slate-500 mt-1 break-all">
              {doc.modulePath}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng định nghĩa"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Formal Lean 4 Definition / Signature */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Định nghĩa / Chữ ký hình thức trong Lean 4
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-700 transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Đã sao chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Sao chép</span>
                  </>
                )}
              </button>
            </div>
            <div className="bg-[#f3f6fb] border border-slate-200/80 rounded-lg px-4 py-3.5 overflow-x-auto">
              <LeanSyntaxBlock code={doc.codeBlock} />
            </div>
          </div>

          {/* Vietnamese Explanation */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Giải thích sư phạm bằng tiếng Việt
            </h3>
            <div className="space-y-2.5">
              {doc.paragraphs.map((para, idx) => (
                <RichInlineParagraph key={idx} text={para} />
              ))}
            </div>
          </div>

          {/* Example Usage */}
          {doc.exampleCode && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                Ví dụ sử dụng trong chứng minh Lean 4
              </h3>
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 overflow-x-auto">
                <LeanSyntaxBlock code={doc.exampleCode} />
              </div>
            </div>
          )}

          {/* Live Official Mathlib4 / Loogle Verification */}
          <div className="pt-2 border-t border-slate-200/80">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Globe className="w-3.5 h-3.5 text-blue-700" />
                <span>Kho chuẩn Mathlib4 trực tuyến (Loogle)</span>
              </span>
              {!liveResult && (
                <button
                  type="button"
                  disabled={liveLoading}
                  onClick={() => void handleFetchLiveMathlib()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {liveLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang truy vấn...</span>
                    </>
                  ) : (
                    <span>Tra khai báo gốc trên Mathlib4</span>
                  )}
                </button>
              )}
            </div>

            {liveError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2 m-0">
                {liveError}
              </p>
            )}

            {liveResult && (
              <div className="space-y-2.5">
                {liveResult.hits.length === 0 ? (
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3 py-2 m-0">
                    Không có khai báo trùng khớp trực tiếp cho{' '}
                    <code className="cm-lean-inline-code">{mathlibQuery}</code> trên Loogle (có thể là chiến thuật/ký hiệu cú pháp cốt lõi). Bạn có thể mở tìm kiếm toàn văn trên Mathlib4 API Docs bên dưới.
                  </p>
                ) : (
                  liveResult.hits.slice(0, 3).map((hit) => {
                    const safeUrl = isSafeExternalHttps(hit.docs_url) ? hit.docs_url : '#';
                    return (
                      <div
                        key={`${hit.module}::${hit.name}`}
                        className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-slate-900 break-all">
                            {hit.name}
                          </span>
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-blue-700 hover:underline shrink-0"
                          >
                            <span>Mathlib4 Docs</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {hit.module}
                        </div>
                        <div className="bg-white border border-slate-200/80 rounded-md px-2.5 py-2 overflow-x-auto">
                          <LeanSyntaxBlock code={`${hit.name} ${hit.type}`} />
                        </div>
                        {hit.doc && (
                          <p className="text-xs text-slate-600 leading-relaxed m-0">
                            {hit.doc}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer Bar */}
        <div className="px-6 py-3 border-t border-[#eceae4] bg-[#faf9f6] flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <BookOpen className="w-3.5 h-3.5 text-slate-400" />
            <span>Tài liệu Lean 4 tiếng Việt · Lean4Vi</span>
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={officialSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-blue-700 transition-colors"
            >
              <span>Mathlib4 API Docs</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            {onOpenGlossary && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGlossary(doc.glossaryQuery ?? doc.token);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 transition-colors cursor-pointer"
              >
                <span>Tra trong Từ điển</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// Main LeanCodePane Component
// =========================================================================

export function LeanCodePane({
  code,
  activeLine,
  selectedRange,
  stepLines,
  annotations,
  glossary,
  onSelectLine,
  onSelectRange,
  onInspectTokenInGlossary,
}: LeanCodePaneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [inspectedDoc, setInspectedDoc] = useState<RichHoverDoc | null>(null);

  const onSelectLineRef = useRef(onSelectLine);
  onSelectLineRef.current = onSelectLine;

  const onSelectRangeRef = useRef(onSelectRange);
  onSelectRangeRef.current = onSelectRange;

  const onInspectGlossaryRef = useRef(onInspectTokenInGlossary);
  onInspectGlossaryRef.current = onInspectTokenInGlossary;

  const activeLineRef = useRef(activeLine);
  activeLineRef.current = activeLine;

  const selectedRangeRef = useRef(selectedRange);
  selectedRangeRef.current = selectedRange;

  const glossaryMap = useMemo(() => {
    const map = new Map<string, GlossaryEntry>();
    for (const item of glossary) {
      map.set(item.token, item);
    }
    return map;
  }, [glossary]);

  const { hoverByLine, globalHoverMap } = useMemo(() => {
    const byLine = new Map<number, Map<string, HoverSymbolInfo>>();
    const globalMap = new Map<string, HoverSymbolInfo>();
    for (const ann of annotations) {
      if (!ann.hover_items || ann.hover_items.length === 0) continue;
      const m = new Map<string, HoverSymbolInfo>();
      for (const h of ann.hover_items) {
        m.set(h.token, h);
        if (!globalMap.has(h.token)) {
          globalMap.set(h.token, h);
        }
      }
      byLine.set(ann.line_num, m);
    }
    return { hoverByLine: byLine, globalHoverMap: globalMap };
  }, [annotations]);

  const glossaryMapRef = useRef(glossaryMap);
  glossaryMapRef.current = glossaryMap;

  const hoverByLineRef = useRef(hoverByLine);
  hoverByLineRef.current = hoverByLine;

  const globalHoverMapRef = useRef(globalHoverMap);
  globalHoverMapRef.current = globalHoverMap;

  const stepSet = useMemo(() => new Set(stepLines), [stepLines]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const highlightField = createHighlightField({
      activeLine: activeLineRef.current,
      selectedRange: selectedRangeRef.current,
    });

    const stepGutter = gutter({
      class: 'cm-lean-step-gutter',
      lineMarker(view, lineBlock) {
        const lineObj = view.state.doc.lineAt(lineBlock.from);
        if (!stepSet.has(lineObj.number)) return null;
        const { activeLine: curActive, selectedRange: curRange } =
          view.state.field(highlightField);
        const isHighlighted = curRange
          ? lineObj.number >= curRange.startLine && lineObj.number <= curRange.endLine
          : curActive === lineObj.number;
        return new StepDotMarker(isHighlighted);
      },
      lineMarkerChange(update) {
        return update.transactions.some((tr) =>
          tr.effects.some((e) => e.is(setHighlightStateEffect))
        );
      },
    });

    const instantHoverTooltip = hoverTooltip(
      (view, pos, side): Tooltip | null => {
        const found = lookupHoverAtPos(
          view,
          pos,
          side,
          glossaryMapRef.current,
          hoverByLineRef.current,
          globalHoverMapRef.current
        );
        if (!found) return null;
        return {
          pos: found.from,
          end: found.to,
          above: false,
          create() {
            return {
              dom: buildRichDocTooltipDom(
                found.doc,
                (doc) => setInspectedDoc(doc),
                onInspectGlossaryRef.current
                  ? (q) => onInspectGlossaryRef.current?.(q)
                  : undefined
              ),
            };
          },
        };
      },
      { hoverTime: 90 }
    );

    const navKeymap = keymap.of([
      {
        key: 'ArrowDown',
        run(view) {
          const cur = view.state.field(highlightField).activeLine;
          const next = Math.min(view.state.doc.lines, cur + 1);
          if (next !== cur) {
            onSelectRangeRef.current(null);
            onSelectLineRef.current(next);
          }
          return true;
        },
      },
      {
        key: 'ArrowUp',
        run(view) {
          const cur = view.state.field(highlightField).activeLine;
          const prev = Math.max(1, cur - 1);
          if (prev !== cur) {
            onSelectRangeRef.current(null);
            onSelectLineRef.current(prev);
          }
          return true;
        },
      },
      {
        key: 'Escape',
        run() {
          onSelectRangeRef.current(null);
          return true;
        },
      },
    ]);

    const pointerHandlers = EditorView.domEventHandlers({
      mousedown(event, view) {
        const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
        if (pos === null) return false;
        const clickedLine = view.state.doc.lineAt(pos).number;

        if (event.shiftKey) {
          event.preventDefault();
          const anchor = activeLineRef.current || clickedLine;
          const startLine = Math.min(anchor, clickedLine);
          const endLine = Math.max(anchor, clickedLine);
          onSelectRangeRef.current({ startLine, endLine });
          return true;
        }

        onSelectLineRef.current(clickedLine);
        return false;
      },
      mouseup(event, view) {
        const sel = view.state.selection.main;
        if (!sel.empty) {
          const startLine = view.state.doc.lineAt(sel.from).number;
          const endPos = sel.to > sel.from ? sel.to - 1 : sel.to;
          const endLine = view.state.doc.lineAt(endPos).number;
          if (endLine > startLine || sel.to - sel.from >= 4) {
            onSelectRangeRef.current({ startLine, endLine });
            onSelectLineRef.current(startLine);
          }
        } else {
          if (!event.shiftKey && selectedRangeRef.current) {
            onSelectRangeRef.current(null);
          }
        }
        return false;
      },
    });

    const state = EditorState.create({
      doc: code,
      extensions: [
        EditorState.readOnly.of(true),
        EditorView.editable.of(false),
        EditorView.contentAttributes.of({
          tabindex: '0',
          'aria-label':
            'Trình xem mã nguồn Lean 4 chỉ đọc — di chuột ký hiệu/hàm để tra cứu tài liệu chi tiết, kéo bôi đen hoặc Shift+Click để đánh dấu nhiều dòng',
        }),
        tooltips({
          parent: document.body,
          position: 'fixed',
        }),
        highlightField,
        stepGutter,
        lineNumbers(),
        lean4Language,
        syntaxHighlighting(lean4HighlightStyle),
        instantHoverTooltip,
        navKeymap,
        pointerHandlers,
      ],
    });

    const view = new EditorView({ state, parent: container });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [code, stepSet]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const clampedLine = Math.max(1, Math.min(view.state.doc.lines, activeLine));
    const line = view.state.doc.line(clampedLine);
    view.dispatch({
      effects: [
        setHighlightStateEffect.of({
          activeLine: clampedLine,
          selectedRange,
        }),
        EditorView.scrollIntoView(line.from, { y: 'nearest' }),
      ],
    });
  }, [activeLine, selectedRange]);

  return (
    <>
      <div
        ref={containerRef}
        className="h-full w-full overflow-hidden bg-white focus-within:ring-2 focus-within:ring-blue-500/30"
      />
      {inspectedDoc && (
        <FullDefinitionModal
          doc={inspectedDoc}
          onClose={() => setInspectedDoc(null)}
          onOpenGlossary={onInspectTokenInGlossary}
        />
      )}
    </>
  );
}
