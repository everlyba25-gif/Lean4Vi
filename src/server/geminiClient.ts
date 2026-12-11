import {
  GoogleGenAI,
  ThinkingLevel,
  type GenerateContentResponse,
  type Schema,
} from '@google/genai';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const SECONDARY_FALLBACK_MODEL = 'gemini-4-neon';

export class UpstreamAiError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = 'UpstreamAiError';
    this.statusCode = statusCode;
  }
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new UpstreamAiError(
      'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra khóa API trong Settings > Secrets.',
      503
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractErrorDetails(err: unknown): { code: number | null; status: string; raw: string } {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  let code: number | null = null;
  let status = '';

  const errObj = err as { status?: number; code?: number } | undefined;
  if (typeof errObj?.status === 'number') code = errObj.status;
  else if (typeof errObj?.code === 'number') code = errObj.code;

  try {
    const jsonStart = raw.indexOf('{');
    if (jsonStart !== -1) {
      const parsed = JSON.parse(raw.slice(jsonStart)) as {
        error?: { code?: number; status?: string };
      };
      if (typeof parsed?.error?.code === 'number') code = parsed.error.code;
      if (typeof parsed?.error?.status === 'string') status = parsed.error.status;
    }
  } catch {
    // Fallback to string matching below
  }

  if (!status) {
    if (raw.includes('UNAVAILABLE') || code === 503) status = 'UNAVAILABLE';
    else if (raw.includes('RESOURCE_EXHAUSTED') || code === 429) status = 'RESOURCE_EXHAUSTED';
    else if (raw.includes('PERMISSION_DENIED') || code === 403) status = 'PERMISSION_DENIED';
    else if (raw.includes('NOT_FOUND') || code === 404) status = 'NOT_FOUND';
    else if (raw.includes('API_KEY_INVALID') || code === 400) status = 'INVALID_ARGUMENT';
  }

  return { code, status, raw };
}

function isRetryable(code: number | null, status: string): boolean {
  return (
    code === 503 ||
    code === 500 ||
    code === 429 ||
    code === 404 ||
    status === 'UNAVAILABLE' ||
    status === 'INTERNAL' ||
    status === 'DEADLINE_EXCEEDED' ||
    status === 'NOT_FOUND'
  );
}

function formatFriendlyError(err: unknown): UpstreamAiError {
  if (err instanceof UpstreamAiError) return err;
  const { code, status, raw } = extractErrorDetails(err);

  if (code === 503 || status === 'UNAVAILABLE') {
    return new UpstreamAiError(
      'Máy chủ AI đang có lượng truy cập cao tạm thời (503). Hệ thống đã thử lại tự động nhưng vẫn quá tải — vui lòng nhấn Thử lại sau vài giây.',
      503
    );
  }
  if (code === 429 || status === 'RESOURCE_EXHAUSTED') {
    return new UpstreamAiError(
      'Đã chạm giới hạn tần suất gọi API Gemini (429). Vui lòng đợi một lát rồi thử lại, hoặc kiểm tra gói API trong Settings > Secrets.',
      429
    );
  }
  if (code === 403 || status === 'PERMISSION_DENIED' || raw.includes('API_KEY_INVALID')) {
    return new UpstreamAiError(
      'Khóa API Gemini không hợp lệ hoặc thiếu quyền truy cập. Vui lòng kiểm tra khóa trong Settings > Secrets.',
      403
    );
  }

  return new UpstreamAiError(
    'Không thể kết nối tới dịch vụ AI để xử lý yêu cầu lúc này. Vui lòng thử lại sau giây lát.',
    502
  );
}

/**
 * Executes a structured-JSON Gemini generateContent call with exponential backoff
 * retries and automatic fallback across Gemini models if the primary model
 * experiences a temporary 503/UNAVAILABLE traffic spike.
 */
export async function generateStructuredJson(params: {
  contents: string;
  systemInstruction: string;
  responseSchema: Schema;
  thinkingLevel?: ThinkingLevel;
}): Promise<GenerateContentResponse> {
  const ai = getClient();

  const attempts: Array<{ model: string; delayMs: number }> = [
    { model: PRIMARY_MODEL, delayMs: 0 },
    { model: PRIMARY_MODEL, delayMs: 600 },
    { model: FALLBACK_MODEL, delayMs: 300 },
    { model: SECONDARY_FALLBACK_MODEL, delayMs: 300 },
  ];

  let lastError: unknown = null;

  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }

    try {
      const config: {
        systemInstruction: string;
        responseMimeType: string;
        responseSchema: Schema;
        thinkingConfig?: { thinkingLevel: ThinkingLevel };
      } = {
        systemInstruction: params.systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: params.responseSchema,
      };

      if (attempt.model === PRIMARY_MODEL || attempt.model === SECONDARY_FALLBACK_MODEL) {
        config.thinkingConfig = {
          thinkingLevel: params.thinkingLevel ?? ThinkingLevel.LOW,
        };
      }

      return await ai.models.generateContent({
        model: attempt.model,
        contents: params.contents,
        config,
      });
    } catch (err) {
      lastError = err;
      const { code, status } = extractErrorDetails(err);
      if (!isRetryable(code, status)) {
        throw formatFriendlyError(err);
      }
    }
  }

  throw formatFriendlyError(lastError);
}
