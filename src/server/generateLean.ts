import { ThinkingLevel, Type } from '@google/genai';
import type { GenerateLeanResponse, LessonTopic } from '../types/lean.ts';
import { generateStructuredJson } from './geminiClient.ts';

const VALID_TOPICS: ReadonlySet<string> = new Set<LessonTopic>([
  'Số học',
  'Tập hợp & Logic',
  'Bất đẳng thức',
]);
const VALID_DIFFICULTIES: ReadonlySet<string> = new Set([
  'Cơ bản',
  'Trung bình',
  'Nâng cao',
]);

export async function generateLeanFromVietnameseProblem(params: {
  problemText: string;
  topicHint?: LessonTopic;
}): Promise<GenerateLeanResponse> {
  const { problemText, topicHint } = params;

  const systemInstruction = `Bạn là giáo sư toán học hình thức và chuyên gia Lean 4 + Mathlib hàng đầu Việt Nam.
Nhiệm vụ: Nhận một đề bài toán truyền thống bằng tiếng Việt, phân tích ý tưởng chứng minh toán học và viết thành mã nguồn Lean 4 chuẩn xác, trong sáng, mang tính sư phạm cao (phù hợp cho học sinh THPT và sinh viên năm nhất học giải phẫu từng dòng).

Quy tắc bắt buộc khi viết mã nguồn Lean 4:
1. Mở đầu bằng đúng 1 dòng chú thích tiếng Việt (\`-- ...\`) tóm tắt đề bài toán.
2. Viết một \`theorem <ten_tieng_anh_chuan_snake_case> ... := by\` hoàn chỉnh, KHÔNG dùng \`sorry\`, KHÔNG dùng \`import\` dư thừa.
3. Sử dụng ký hiệu toán học Unicode chuẩn của Lean 4: \`ℕ\`, \`ℤ\`, \`ℝ\`, \`∀\`, \`∃\`, \`→\`, \`↔\`, \`∧\`, \`∨\`, \`¬\`, \`≤\`, \`∈\`, \`⊆\`, \`∩\`, \`∪\`, \`⟨...⟩\`.
4. Chia chứng minh thành từng dòng tactic rõ ràng (khoảng 4–12 dòng: \`intro\`, \`rcases\`, \`induction\`, \`constructor\`, \`have\`, \`use\`, \`rw\`, \`calc\`, \`ring\`, \`linarith\`, \`exact\`, \`rfl\`) để mỗi dòng tạo ra một bước biến đổi trạng thái (Goal Diff) dễ theo dõi. Tránh gộp toàn bộ lời giải vào một lệnh hộp đen duy nhất nếu có thể tách bước sư phạm rõ ràng.
5. Phân loại chính xác \`topic\` vào ĐÚNG 1 trong 3 giá trị: "Số học", "Tập hợp & Logic", hoặc "Bất đẳng thức".
6. Phân loại \`difficulty\` vào ĐÚNG 1 trong 3 giá trị: "Cơ bản", "Trung bình", hoặc "Nâng cao".
7. \`title\`: tiêu đề bài học tiếng Việt ngắn gọn, rõ ràng (tối đa 120 ký tự).
8. \`strategy_summary\`: 2–3 câu tiếng Việt giải thích ngắn gọn ý tưởng chứng minh toán học và cách ánh xạ sang các tactic Lean 4.`;

  const response = await generateStructuredJson({
    contents: `Đề bài toán bằng tiếng Việt:
${problemText}
${topicHint ? `\nGợi ý chủ đề từ người dùng: ${topicHint}` : ''}

Hãy phân tích đề bài và viết chứng minh Lean 4 hoàn chỉnh theo đúng định dạng JSON.`,
    systemInstruction,
    thinkingLevel: ThinkingLevel.MEDIUM,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Tiêu đề ngắn gọn cho bài học Lean 4 bằng tiếng Việt.',
        },
        topic: {
          type: Type.STRING,
          description: 'Một trong ba chủ đề: Số học, Tập hợp & Logic, Bất đẳng thức.',
        },
        difficulty: {
          type: Type.STRING,
          description: 'Một trong ba mức độ: Cơ bản, Trung bình, Nâng cao.',
        },
        lean_code: {
          type: Type.STRING,
          description: 'Toàn bộ mã nguồn Lean 4 hoàn chỉnh, sạch đẹp, không chứa markdown code fence.',
        },
        strategy_summary: {
          type: Type.STRING,
          description: 'Tóm tắt 2–3 câu ý tưởng giải toán và chiến lược tactic Lean 4.',
        },
      },
      required: ['title', 'topic', 'difficulty', 'lean_code', 'strategy_summary'],
    },
  });

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new Error('Không nhận được mã Lean 4 hợp lệ từ máy chủ AI.');
  }

  let parsed: GenerateLeanResponse;
  try {
    parsed = JSON.parse(rawJson) as GenerateLeanResponse;
  } catch (err) {
    throw new Error(
      `Không thể đọc phản hồi JSON khi sinh mã Lean 4: ${
        err instanceof Error ? err.message : 'Lỗi cú pháp'
      }`
    );
  }

  const cleanedCode = (parsed.lean_code ?? '')
    .replace(/^```(?:lean4?|)\s*\n?/i, '')
    .replace(/\n?```\s*$/i, '')
    .trim();

  if (!cleanedCode) {
    throw new Error('Mã nguồn Lean 4 được sinh ra đang bị trống.');
  }

  const normalizedTopic: LessonTopic = VALID_TOPICS.has(parsed.topic)
    ? (parsed.topic as LessonTopic)
    : topicHint ?? 'Số học';

  const normalizedDifficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao' =
    VALID_DIFFICULTIES.has(parsed.difficulty)
      ? (parsed.difficulty as 'Cơ bản' | 'Trung bình' | 'Nâng cao')
      : 'Trung bình';

  return {
    title: (parsed.title || 'Bài toán chứng minh Lean 4').trim().slice(0, 140),
    topic: normalizedTopic,
    difficulty: normalizedDifficulty,
    lean_code: cleanedCode,
    strategy_summary: (parsed.strategy_summary || '').trim(),
  };
}
