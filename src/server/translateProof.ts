import { Type } from '@google/genai';
import type {
  LessonDetail,
  TraditionalProof,
  TranslateProofResponse,
} from '../types/lean.ts';
import { getCachedTraditionalProof, saveCachedTraditionalProof } from './db.ts';
import { generateStructuredJson } from './geminiClient.ts';

export async function translateLinesToTraditionalProof(params: {
  lesson: LessonDetail;
  startLine: number;
  endLine: number;
  forceRefresh?: boolean;
}): Promise<TranslateProofResponse> {
  const { lesson, startLine, endLine, forceRefresh = false } = params;

  if (!forceRefresh) {
    const cached = getCachedTraditionalProof(
      lesson.id,
      startLine,
      endLine,
      lesson.code_hash
    );
    if (cached) {
      return {
        cached: true,
        start_line: startLine,
        end_line: endLine,
        proof: cached,
      };
    }
  }

  const selectedAnnotations = lesson.line_annotations.filter(
    (a) => a.line_num >= startLine && a.line_num <= endLine
  );

  const selectedBlockText = selectedAnnotations
    .map((a) => {
      const stateInfo =
        a.goal_before || a.goal_after
          ? `\n   - Goal Before: ${(a.goal_before ?? 'N/A').replace(/\n/g, ' | ')}\n   - Goal After: ${(a.goal_after ?? 'N/A').replace(/\n/g, ' | ')}`
          : '';
      return `Dòng ${a.line_num}: ${a.code_text}${stateInfo}`;
    })
    .join('\n');

  const fullCodeNumbered = lesson.raw_code
    .split('\n')
    .map((line, i) => `${i + 1}: ${line}`)
    .join('\n');

  const isWholeLesson =
    startLine === 1 && endLine === lesson.line_annotations.length;

  const systemInstruction = `Bạn là giáo viên Toán THPT chuyên và giảng viên Toán đại cương Việt Nam am hiểu sâu sắc Lean 4.
Nhiệm vụ: Chuyển đổi một đoạn mã chứng minh Lean 4 (dựa chặt chẽ trên mã nguồn và trạng thái Goal Before / Goal After thực tế) thành một **bài giải toán tự luận bằng tiếng Việt theo phong cách sách giáo khoa / bài thi truyền thống**.

Quy tắc bắt buộc:
1. Văn phong toán học Việt Nam tự nhiên, chặt chẽ, mạch lạc: sử dụng các cụm từ quen thuộc như "Ta chứng minh bằng phương pháp quy nạp...", "Với n = 0, ta có...", "Giả sử mệnh đề đúng với n = k, tức là...", "Đặt...", "Xét trường hợp 1...", "Thay vào vế trái ta được...", "Suy ra điều phải chứng minh (đpcm)."
2. TUYỆT ĐỐI trung thành với logic của các dòng Lean 4 được chọn và sự biến đổi từ Goal Before sang Goal After — không tự bịa thêm bước toán không có trong đoạn mã.
3. Nếu người dùng chỉ đánh dấu một phần của bài chứng minh (ví dụ chỉ nhánh quy nạp hoặc vài dòng giữa), hãy viết đúng phần diễn giải tương ứng của đoạn đó, nêu rõ ngữ cảnh giả thiết đang có ở đầu đoạn và kết quả đạt được ở cuối đoạn.
4. Nhóm các dòng liên kết chặt chẽ thành từng bước tự luận tự nhiên (mỗi phần tử trong mảng steps ghi rõ line_start và line_end nằm trong khoảng [${startLine}, ${endLine}]).
5. Với các trường heading, statement, steps, conclusion, pedagogical_note: viết ký hiệu toán học bằng Unicode sạch đẹp (∀, ∃, ∈, ℕ, ℤ, ℝ, ≤, ≥, ², ∩, ∪, ⊆, →, ↔), KHÔNG dùng dấu $ hay cú pháp LaTeX thô.
6. RIÊNG trường markdown_proof: trình bày toàn bộ bài giải thành một tài liệu Markdown học thuật hoàn chỉnh hỗ trợ đầy đủ công thức toán LaTeX/KaTeX (dùng $...$ cho công thức cùng dòng và $$...$$ cho biểu thức trọng tâm tách dòng; dùng tiêu đề ###, chữ đậm **Đề bài.**, **Chứng minh.**, danh sách các trường hợp/bước mạch lạc, ký hiệu chuẩn \\forall, \\exists, \\in, \\subseteq, \\cap, \\cup, \\setminus, \\mathbb{N}, \\mathbb{Z}, \\mathbb{R}, \\le, \\ge, \\Rightarrow, \\Leftrightarrow và kết thúc bằng $\\blacksquare$).`;

  const response = await generateStructuredJson({
    contents: `Tên bài học: ${lesson.title}
Chủ đề: ${lesson.topic}
Phạm vi người dùng đánh dấu: ${
      isWholeLesson
        ? `Toàn bộ bài học (Dòng ${startLine}–${endLine})`
        : `Đoạn từ dòng ${startLine} đến dòng ${endLine}`
    }

Toàn bộ mã nguồn để tham khảo ngữ cảnh:
${fullCodeNumbered}

Chi tiết đoạn mã được đánh dấu kèm trạng thái Lean 4 (Ground Truth):
${selectedBlockText}

Hãy diễn giải đoạn mã được đánh dấu thành một bài giải toán truyền thống bằng tiếng Việt.`,
    systemInstruction,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        heading: {
          type: Type.STRING,
          description: 'Tiêu đề bài giải hoặc phần chứng minh bằng tiếng Việt tự nhiên.',
        },
        statement: {
          type: Type.STRING,
          description: 'Phát biểu bài toán hoặc mục tiêu của đoạn chứng minh đang xét bằng lời toán học.',
        },
        steps: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              line_start: { type: Type.INTEGER },
              line_end: { type: Type.INTEGER },
              lean_tactics: {
                type: Type.STRING,
                description: 'Tên ngắn gọn các lệnh Lean 4 tương ứng (ví dụ: induction n, rw [Nat.add_succ]).',
              },
              math_prose: {
                type: Type.STRING,
                description: 'Đoạn văn bài giải toán tự luận tiếng Việt truyền thống.',
              },
              formula: {
                type: Type.STRING,
                description: 'Biểu thức toán học trọng tâm của bước này (chuỗi rỗng nếu không cần tách dòng công thức).',
              },
            },
            required: ['line_start', 'line_end', 'lean_tactics', 'math_prose', 'formula'],
          },
        },
        conclusion: {
          type: Type.STRING,
          description: 'Câu kết luận của đoạn chứng minh (ví dụ: Vậy 0 + n = n với mọi n ∈ ℕ (đpcm).).',
        },
        pedagogical_note: {
          type: Type.STRING,
          description: '1–2 câu ghi chú đối chiếu ngắn gọn giữa cách viết Lean 4 và cách trình bày bài thi tự luận.',
        },
        markdown_proof: {
          type: Type.STRING,
          description: 'Toàn bộ bài giải toán truyền thống bằng tiếng Việt ở định dạng Markdown đầy đủ kèm công thức toán LaTeX ($...$ và $$...$$).',
        },
      },
      required: ['heading', 'statement', 'steps', 'conclusion', 'pedagogical_note', 'markdown_proof'],
    },
  });

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new Error('Gemini không trả về kết quả diễn giải hợp lệ.');
  }

  let parsed: TraditionalProof;
  try {
    parsed = JSON.parse(rawJson) as TraditionalProof;
    if (!parsed || !Array.isArray(parsed.steps)) {
      throw new Error('Cấu trúc dữ liệu bài giải không hợp lệ.');
    }
  } catch (err) {
    throw new Error(
      `Không thể phân tích kết quả bài giải: ${err instanceof Error ? err.message : 'Lỗi JSON'}`
    );
  }

  // Clamp line references cleanly within [startLine, endLine]
  const normalizedProof: TraditionalProof = {
    heading: parsed.heading || lesson.title,
    statement: parsed.statement || '',
    steps: parsed.steps.map((s) => {
      const clampedStart = Math.max(startLine, Math.min(endLine, Number(s.line_start) || startLine));
      const clampedEnd = Math.max(
        clampedStart,
        Math.min(endLine, Number(s.line_end) || clampedStart)
      );
      return {
        line_start: clampedStart,
        line_end: clampedEnd,
        lean_tactics: s.lean_tactics || '',
        math_prose: s.math_prose || '',
        formula: s.formula?.trim() ? s.formula.trim() : undefined,
      };
    }),
    conclusion: parsed.conclusion || '',
    pedagogical_note: parsed.pedagogical_note || '',
    markdown_proof: parsed.markdown_proof?.trim() || undefined,
  };

  saveCachedTraditionalProof(
    lesson.id,
    startLine,
    endLine,
    lesson.code_hash,
    normalizedProof
  );

  return {
    cached: false,
    start_line: startLine,
    end_line: endLine,
    proof: normalizedProof,
  };
}
