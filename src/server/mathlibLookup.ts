import { Type } from '@google/genai';
import type {
  MathlibExplainResponse,
  MathlibSearchHit,
  MathlibSearchResponse,
} from '../types/lean.ts';
import { generateStructuredJson } from './geminiClient.ts';

const LOOGLE_JSON_ORIGIN = 'https://loogle.lean-lang.org/json';
const LOOGLE_WEB_ORIGIN = 'https://loogle.lean-lang.org/';
const MATHLIB4_DOCS_ORIGIN = 'https://leanprover-community.github.io/mathlib4_docs/';
const VALID_MODULE_RE = /^[A-Za-z0-9_.]+$/;

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_SIZE = 200;

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const searchCache = new Map<string, CacheEntry<Omit<MathlibSearchResponse, 'cached'>>>();
const explainCache = new Map<string, CacheEntry<Omit<MathlibExplainResponse, 'cached'>>>();

function setWithEviction<T>(map: Map<string, CacheEntry<T>>, key: string, value: T) {
  if (map.size >= MAX_CACHE_SIZE) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) {
      map.delete(oldestKey);
    }
  }
  map.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

function getFresh<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return null;
  }
  return entry.value;
}

export function buildMathlibDocsUrl(moduleName: string, declName: string): string {
  const cleanModule = moduleName.trim();
  const cleanDecl = declName.trim();
  if (!VALID_MODULE_RE.test(cleanModule)) {
    return `${MATHLIB4_DOCS_ORIGIN}find/?pattern=${encodeURIComponent(cleanDecl)}`;
  }
  const modulePath = cleanModule.replace(/\./g, '/');
  return `${MATHLIB4_DOCS_ORIGIN}${modulePath}.html#${encodeURIComponent(cleanDecl)}`;
}

interface RawLoogleHit {
  name?: unknown;
  module?: unknown;
  type?: unknown;
  doc?: unknown;
}

interface RawLoogleResponse {
  count?: unknown;
  header?: unknown;
  hits?: unknown;
  error?: unknown;
  suggestions?: unknown;
}

async function fetchLoogleRaw(query: string): Promise<RawLoogleResponse> {
  const url = new URL(LOOGLE_JSON_ORIGIN);
  url.searchParams.set('q', query);

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Lean4Vi-Edu/1.0 (https://loogle.lean-lang.org)',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`Kho tra cứu Loogle tạm thời phản hồi mã lỗi ${response.status}.`);
  }

  return (await response.json()) as RawLoogleResponse;
}

function normalizeHits(rawHits: unknown): MathlibSearchHit[] {
  if (!Array.isArray(rawHits)) return [];
  const results: MathlibSearchHit[] = [];

  for (const item of rawHits.slice(0, 14)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as RawLoogleHit;
    const name = typeof rec.name === 'string' ? rec.name.trim() : '';
    const moduleName = typeof rec.module === 'string' ? rec.module.trim() : '';
    const typeSig = typeof rec.type === 'string' ? rec.type.trim() : '';
    const doc =
      typeof rec.doc === 'string' && rec.doc.trim().length > 0
        ? rec.doc.trim()
        : null;

    if (!name || !moduleName) continue;

    results.push({
      name,
      module: moduleName,
      type: typeSig,
      doc,
      docs_url: buildMathlibDocsUrl(moduleName, name),
      loogle_url: `${LOOGLE_WEB_ORIGIN}?q=${encodeURIComponent(name)}`,
    });
  }

  return results;
}

export async function searchMathlibOnline(rawQuery: string): Promise<MathlibSearchResponse> {
  const trimmed = rawQuery.trim();
  const cacheKey = trimmed.toLowerCase();
  const cached = getFresh(searchCache, cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  let effectiveQuery = trimmed;
  let raw = await fetchLoogleRaw(effectiveQuery);
  let hits = normalizeHits(raw.hits);

  // If direct Lean identifier lookup errored or returned 0 hits for a plain word/substring
  // (e.g. "add_comm", "mem_inter", "induction"), retry with Loogle's name-substring syntax `"..."`
  const isSimpleToken = /^[A-Za-z0-9_.']+$/.test(trimmed);
  if (hits.length === 0 && isSimpleToken && !trimmed.startsWith('"')) {
    const quotedQuery = `"${trimmed}"`;
    try {
      const fallbackRaw = await fetchLoogleRaw(quotedQuery);
      const fallbackHits = normalizeHits(fallbackRaw.hits);
      if (fallbackHits.length > 0) {
        raw = fallbackRaw;
        hits = fallbackHits;
        effectiveQuery = quotedQuery;
      }
    } catch {
      // Keep original response if fallback fails
    }
  }

  const count =
    typeof raw.count === 'number' && Number.isFinite(raw.count)
      ? raw.count
      : hits.length;
  const header =
    typeof raw.header === 'string' && raw.header.trim()
      ? raw.header.trim()
      : hits.length > 0
        ? `Tìm thấy ${count} khai báo trong Lean 4 / Mathlib4.`
        : '';
  const suggestions = Array.isArray(raw.suggestions)
    ? raw.suggestions.filter((s): s is string => typeof s === 'string').slice(0, 6)
    : [];
  const error =
    hits.length === 0 && typeof raw.error === 'string' && raw.error.trim()
      ? raw.error.trim()
      : undefined;

  const payload: Omit<MathlibSearchResponse, 'cached'> = {
    query: trimmed,
    effective_query: effectiveQuery,
    count,
    header,
    hits,
    suggestions,
    error,
    source: 'loogle.lean-lang.org',
  };

  setWithEviction(searchCache, cacheKey, payload);
  return { ...payload, cached: false };
}

export async function explainMathlibHitInVietnamese(input: {
  name: string;
  module: string;
  type: string;
  doc: string | null;
}): Promise<MathlibExplainResponse> {
  const cacheKey = `${input.module}::${input.name}`;
  const cached = getFresh(explainCache, cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const systemInstruction = `Bạn là giáo sư toán học hình thức và chuyên gia Lean 4 / Mathlib4 tại Việt Nam.
Nhiệm vụ: Giải thích một khai báo thật từ thư viện chuẩn Lean 4 / Mathlib4 sang tiếng Việt dễ hiểu, chính xác tuyệt đối theo chữ ký kiểu (type signature) và docstring gốc.
Quy tắc:
- Không bịa đặt thêm định lý hoặc tham số không có trong chữ ký kiểu.
- vi_summary: 1 câu tóm tắt ngắn gọn khai báo này là gì và dùng để làm gì.
- vi_detail: 2-3 câu giải thích ý nghĩa các tham số, giả thiết kiểu (như [CommRing R], (a : R)) và cách dùng trong chứng minh Lean 4 (dùng \`...\` bao quanh ký hiệu/tên biến).
- vi_example: 1 ví dụ mã Lean 4 ngắn gọn (2-4 dòng) minh họa cách gọi hoặc áp dụng khai báo này.`;

  const response = await generateStructuredJson({
    contents: `Tên khai báo: ${input.name}
Module: ${input.module}
Chữ ký kiểu (Type signature):
${input.name} ${input.type}
Docstring gốc từ Mathlib4:
${input.doc ?? '(Không có docstring tiếng Anh trong mã nguồn)'}`,
    systemInstruction,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        vi_summary: { type: Type.STRING },
        vi_detail: { type: Type.STRING },
        vi_example: { type: Type.STRING },
      },
      required: ['vi_summary', 'vi_detail', 'vi_example'],
    },
  });

  const parsed = JSON.parse((response.text ?? '').trim()) as {
    vi_summary: string;
    vi_detail: string;
    vi_example: string;
  };

  const payload: Omit<MathlibExplainResponse, 'cached'> = {
    name: input.name,
    module: input.module,
    vi_summary: parsed.vi_summary,
    vi_detail: parsed.vi_detail,
    vi_example: parsed.vi_example,
  };

  setWithEviction(explainCache, cacheKey, payload);
  return { ...payload, cached: false };
}
