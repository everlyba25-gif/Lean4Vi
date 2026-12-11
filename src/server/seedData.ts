import type { GlossaryEntry, HoverSymbolInfo, LessonTopic } from '../types/lean.ts';

export interface SeedLineAnnotation {
  line_num: number;
  code_text: string;
  goal_before: string | null;
  goal_after: string | null;
  hover_items: HoverSymbolInfo[];
  vi_summary: string;
  vi_detail: string;
  has_state_change: boolean;
}

export interface SeedLesson {
  title: string;
  topic: LessonTopic;
  difficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao';
  raw_code: string;
  annotations: SeedLineAnnotation[];
}

export const SEED_GLOSSARY: GlossaryEntry[] = [
  {
    token: '⊢',
    category: 'symbol',
    vi_name: 'Mục tiêu cần chứng minh (Turnstile)',
    vi_short_desc: 'Phân tách các giả thiết ở phía trên với mệnh đề đích cần chứng minh ở phía dưới.',
    example: 'n : ℕ\n⊢ n + 0 = n',
  },
  {
    token: '∀',
    category: 'symbol',
    vi_name: 'Lượng từ với mọi (For all)',
    vi_short_desc: 'Khẳng định một tính chất đúng với mọi phần tử thuộc tập hợp hoặc kiểu dữ liệu cho trước.',
    example: '∀ n : ℕ, n + 0 = n',
  },
  {
    token: '∃',
    category: 'symbol',
    vi_name: 'Lượng từ tồn tại (Exists)',
    vi_short_desc: 'Khẳng định có ít nhất một phần tử thỏa mãn điều kiện cho trước. Thường chứng minh bằng tactic use.',
    example: '∃ k : ℤ, n = 2 * k',
  },
  {
    token: '→',
    category: 'symbol',
    vi_name: 'Phép kéo theo / Hàm số (Implies)',
    vi_short_desc: 'Nếu mệnh đề bên trái đúng thì mệnh đề bên phải đúng; cũng là ký hiệu kiểu hàm từ A sang B.',
    example: 'P → Q  (Nếu P thì Q)',
  },
  {
    token: '↔',
    category: 'symbol',
    vi_name: 'Tương đương logic (If and only if)',
    vi_short_desc: 'Hai mệnh đề đúng/sai cùng nhau (P kéo theo Q và Q kéo theo P). Dùng constructor để tách hai chiều.',
    example: '¬(P ∨ Q) ↔ ¬P ∧ ¬Q',
  },
  {
    token: '∧',
    category: 'symbol',
    vi_name: 'Phép hội — Và (Logical And)',
    vi_short_desc: 'Cả hai mệnh đề P và Q đều đúng. Tách bằng constructor (ở mục tiêu) hoặc rcases (ở giả thiết).',
    example: 'h : P ∧ Q',
  },
  {
    token: '∨',
    category: 'symbol',
    vi_name: 'Phép tuyển — Hoặc (Logical Or)',
    vi_short_desc: 'Ít nhất một trong hai mệnh đề P hoặc Q đúng. Chọn nhánh bằng left hoặc right.',
    example: '⊢ P ∨ Q',
  },
  {
    token: '¬',
    category: 'symbol',
    vi_name: 'Phép phủ định (Not)',
    vi_short_desc: 'Phủ định mệnh đề P. Trong Lean 4, ¬P được định nghĩa tương đương với P → False.',
    example: '¬P  ≡  P → False',
  },
  {
    token: 'ℕ',
    category: 'symbol',
    vi_name: 'Tập số tự nhiên (Nat)',
    vi_short_desc: 'Tập các số nguyên không âm {0, 1, 2, 3, ...}, được xây dựng quy nạp từ 0 và phép cộng 1 (succ).',
    example: 'n : ℕ',
  },
  {
    token: 'ℤ',
    category: 'symbol',
    vi_name: 'Tập số nguyên (Int)',
    vi_short_desc: 'Tập các số nguyên {..., -2, -1, 0, 1, 2, ...}, có phép trừ đóng và đầy đủ cấu trúc vành.',
    example: 'a b : ℤ',
  },
  {
    token: 'ℝ',
    category: 'symbol',
    vi_name: 'Tập số thực (Real)',
    vi_short_desc: 'Trường số thực đầy đủ trong Mathlib, thường dùng cho các bài toán bất đẳng thức và giải tích.',
    example: 'x y : ℝ',
  },
  {
    token: '≤',
    category: 'symbol',
    vi_name: 'Nhỏ hơn hoặc bằng',
    vi_short_desc: 'Quan hệ thứ tự toàn phần trên số tự nhiên, số nguyên và số thực.',
    example: '2 * a * b ≤ a ^ 2 + b ^ 2',
  },
  {
    token: '∈',
    category: 'symbol',
    vi_name: 'Thuộc tập hợp (Membership)',
    vi_short_desc: 'Biểu thị phần tử x nằm trong tập hợp A. Trong Lean 4, tập Set α là một vị từ α → Prop.',
    example: 'x ∈ A ∩ B',
  },
  {
    token: '⊆',
    category: 'symbol',
    vi_name: 'Tập hợp con (Subset)',
    vi_short_desc: 'Mọi phần tử thuộc A đều thuộc B: A ⊆ B có nghĩa là ∀ x, x ∈ A → x ∈ B.',
    example: 'A ∩ B ⊆ B ∩ A',
  },
  {
    token: '∩',
    category: 'symbol',
    vi_name: 'Giao hai tập hợp (Intersection)',
    vi_short_desc: 'Tập hợp các phần tử thuộc đồng thời cả A và B: x ∈ A ∩ B ↔ x ∈ A ∧ x ∈ B.',
    example: 'A ∩ B',
  },
  {
    token: '∪',
    category: 'symbol',
    vi_name: 'Hợp hai tập hợp (Union)',
    vi_short_desc: 'Tập hợp các phần tử thuộc ít nhất một trong hai tập A hoặc B: x ∈ A ∪ B ↔ x ∈ A ∨ x ∈ B.',
    example: 'A ∪ B',
  },
  {
    token: ':=',
    category: 'symbol',
    vi_name: 'Định nghĩa / Gán chứng minh',
    vi_short_desc: 'Bắt đầu phần thân của một định lý, bổ đề hoặc định nghĩa hàm.',
    example: 'theorem add_zero (n : ℕ) : n + 0 = n := by',
  },
  {
    token: '⟨',
    category: 'symbol',
    vi_name: 'Bộ ngoặc cấu trúc (Anonymous Constructor)',
    vi_short_desc: 'Đóng gói nhanh các thành phần để tạo chứng minh cho phép hội (∧), tồn tại (∃) hoặc tương đương (↔).',
    example: 'exact ⟨hQ, hP⟩',
  },
  {
    token: 'intro',
    category: 'tactic',
    vi_name: 'Đưa giả thiết / biến vào ngữ cảnh',
    vi_short_desc: 'Lấy biến ở lượng từ ∀ hoặc vế trái của phép kéo theo → ở mục tiêu và chuyển lên danh sách giả thiết.',
    example: 'intro x hx',
  },
  {
    token: 'rw',
    category: 'tactic',
    vi_name: 'Thay thế bằng đẳng thức (Rewrite)',
    vi_short_desc: 'Thay thế biểu thức khớp vế trái của một định lý/giả thiết đẳng thức bằng vế phải (dùng ← để thay ngược).',
    example: 'rw [Nat.add_succ, ih]',
  },
  {
    token: 'simp',
    category: 'tactic',
    vi_name: 'Rút gọn tự động (Simplifier)',
    vi_short_desc: 'Áp dụng hàng loạt định lý rút gọn chuẩn trong thư viện để đơn giản hóa mục tiêu hoặc giả thiết.',
    example: 'simp [Nat.add_zero]',
  },
  {
    token: 'exact',
    category: 'tactic',
    vi_name: 'Khớp chính xác mục tiêu',
    vi_short_desc: 'Hoàn tất mục tiêu ngay lập tức bằng một biểu thức hoặc giả thiết có kiểu khớp hoàn toàn với mục tiêu.',
    example: 'exact hPQ hP',
  },
  {
    token: 'apply',
    category: 'tactic',
    vi_name: 'Áp dụng định lý / giả thiết kéo theo',
    vi_short_desc: 'So khớp kết luận của một định lý với mục tiêu hiện tại và biến các điều kiện của định lý thành mục tiêu mới.',
    example: 'apply add_le_add_right',
  },
  {
    token: 'rfl',
    category: 'tactic',
    vi_name: 'Tính phản xạ (Reflexivity)',
    vi_short_desc: 'Chứng minh hai vế bằng nhau theo định nghĩa (x = x) mà không cần biến đổi thêm.',
    example: '⊢ a = a  — giải bằng rfl',
  },
  {
    token: 'induction',
    category: 'tactic',
    vi_name: 'Chứng minh quy nạp toán học',
    vi_short_desc: 'Chia bài toán trên số tự nhiên (hoặc kiểu quy nạp) thành trường hợp cơ sở (zero) và bước quy nạp (succ) kèm giả thiết quy nạp ih.',
    example: 'induction n with | zero => ... | succ k ih => ...',
  },
  {
    token: 'cases',
    category: 'tactic',
    vi_name: 'Xét từng trường hợp (Case Analysis)',
    vi_short_desc: 'Phân rã một giả thiết có nhiều nhánh (như P ∨ Q) hoặc kiểu dữ liệu quy nạp thành các nhánh con riêng biệt.',
    example: 'cases h with | inl hP => ... | inr hQ => ...',
  },
  {
    token: 'constructor',
    category: 'tactic',
    vi_name: 'Tách mục tiêu ghép',
    vi_short_desc: 'Chia mục tiêu dạng P ∧ Q thành 2 mục tiêu con P và Q, hoặc tách P ↔ Q thành 2 chiều P → Q và Q → P.',
    example: 'constructor',
  },
  {
    token: 'rcases',
    category: 'tactic',
    vi_name: 'Phân rã giả thiết theo mẫu',
    vi_short_desc: 'Tách nhanh giả thiết phức hợp (như ∧, ∨, ∃) thành các thành phần con theo mẫu ⟨a, b⟩ hoặc h1 | h2.',
    example: 'rcases hx with ⟨hxA, hxB⟩',
  },
  {
    token: 'have',
    category: 'tactic',
    vi_name: 'Tạo bước đệm trung gian (Bổ đề cục bộ)',
    vi_short_desc: 'Chứng minh trước một khẳng định phụ rồi thêm nó vào danh sách giả thiết để sử dụng ở các dòng sau.',
    example: 'have hsq : 0 ≤ (a - b) ^ 2 := sq_nonneg (a - b)',
  },
  {
    token: 'linarith',
    category: 'tactic',
    vi_name: 'Giải bất đẳng thức tuyến tính tự động',
    vi_short_desc: 'Tự động kết hợp các giả thiết bất đẳng thức và đẳng thức bậc nhất để chứng minh mục tiêu.',
    example: 'linarith',
  },
  {
    token: 'ring',
    category: 'tactic',
    vi_name: 'Biến đổi đại số trên vành giao hoán',
    vi_short_desc: 'Tự động khai triển, rút gọn và kiểm tra đẳng thức đa thức trên ℤ, ℚ, ℝ bằng các tiên đề vành.',
    example: 'ring',
  },
  {
    token: 'omega',
    category: 'tactic',
    vi_name: 'Quyết định số học nguyên tuyến tính',
    vi_short_desc: 'Tự động giải các bài toán đẳng thức, bất đẳng thức và chia hết tuyến tính trên ℕ và ℤ.',
    example: 'omega',
  },
  {
    token: 'use',
    category: 'tactic',
    vi_name: 'Chỉ ra phần tử tồn tại (Witness)',
    vi_short_desc: 'Cung cấp một giá trị cụ thể x₀ để chứng minh mệnh đề tồn tại ∃ x, P x và chuyển mục tiêu thành P x₀.',
    example: 'use k + m',
  },
  {
    token: 'left',
    category: 'tactic',
    vi_name: 'Chọn nhánh trái của phép tuyển (∨)',
    vi_short_desc: 'Khi mục tiêu là P ∨ Q, chọn chứng minh vế trái P để hoàn thành mệnh đề.',
    example: 'left; exact hP',
  },
  {
    token: 'right',
    category: 'tactic',
    vi_name: 'Chọn nhánh phải của phép tuyển (∨)',
    vi_short_desc: 'Khi mục tiêu là P ∨ Q, chọn chứng minh vế phải Q để hoàn thành mệnh đề.',
    example: 'right; exact hQ',
  },
  {
    token: 'by',
    category: 'tactic',
    vi_name: 'Chuyển sang chế độ Tactic',
    vi_short_desc: 'Mở khối chứng minh tương tác từng bước (tactic mode) trong Lean 4.',
    example: ':= by',
  },
  {
    token: 'calc',
    category: 'tactic',
    vi_name: 'Chuỗi biến đổi liên tiếp (Calculational Proof)',
    vi_short_desc: 'Trình bày chứng minh dạng chuỗi đẳng thức hoặc bất đẳng thức quen thuộc như trong sách giáo khoa toán.',
    example: 'calc a ≤ b := h1\n  _ ≤ c := h2',
  },
];

export const SEED_LESSONS: SeedLesson[] = [
  // =========================================================================
  // CHỦ ĐỀ 1: SỐ HỌC (4 bài học)
  // =========================================================================
  {
    title: 'Bài 1: Phép cộng với 0 và tính phản xạ (n + 0 = n)',
    topic: 'Số học',
    difficulty: 'Cơ bản',
    raw_code: `-- Bài 1: Chứng minh 0 + n = n bằng quy nạp trên số tự nhiên
theorem zero_add_eq (n : ℕ) : 0 + n = n := by
  induction n with
  | zero =>
    rfl
  | succ k ih =>
    rw [Nat.add_succ]
    rw [ih]`,
    annotations: [
      {
        line_num: 1,
        code_text: '-- Bài 1: Chứng minh 0 + n = n bằng quy nạp trên số tự nhiên',
        goal_before: null,
        goal_after: null,
        hover_items: [],
        vi_summary: 'Dòng chú thích mô tả mục tiêu của bài toán.',
        vi_detail: 'Các dòng bắt đầu bằng `--` là chú thích cho người đọc; trình biên dịch Lean 4 bỏ qua hoàn toàn dòng này và không tạo trạng thái chứng minh.',
        has_state_change: false,
      },
      {
        line_num: 2,
        code_text: 'theorem zero_add_eq (n : ℕ) : 0 + n = n := by',
        goal_before: 'Chưa mở khối chứng minh',
        goal_after: 'n : ℕ\n⊢ 0 + n = n',
        hover_items: [
          {
            token: 'ℕ',
            kind: 'symbol',
            type_signature: 'Nat : Type',
            docstring: 'The type of natural numbers, starting at zero.',
            vi_note: 'Tập số tự nhiên {0, 1, 2, ...} được định nghĩa đệ quy bởi 0 và phép kế tiếp succ.',
          },
          {
            token: 'by',
            kind: 'tactic',
            type_signature: 'tactic mode initiator',
            docstring: 'Enters tactic mode to construct a proof step by step.',
            vi_note: 'Khởi tạo trạng thái chứng minh đầu tiên với biến giả thiết n : ℕ và mục tiêu 0 + n = n.',
          },
        ],
        vi_summary: 'Khai báo định lý và mở chế độ chứng minh với mục tiêu 0 + n = n.',
        vi_detail: 'Trong Lean 4, phép cộng `a + b` được định nghĩa đệ quy theo tham số thứ hai `b` (`a + 0 = a`, `a + (k + 1) = (a + k) + 1`). Vì `n` nằm ở vế phải của `0 + n`, Lean không thể rút gọn ngay mà ta cần chứng minh bằng quy nạp theo `n`.',
        has_state_change: true,
      },
      {
        line_num: 3,
        code_text: '  induction n with',
        goal_before: 'n : ℕ\n⊢ 0 + n = n',
        goal_after: 'case zero\n⊢ 0 + 0 = 0\n\ncase succ\nk : ℕ\nih : 0 + k = k\n⊢ 0 + (k + 1) = k + 1',
        hover_items: [
          {
            token: 'induction',
            kind: 'tactic',
            type_signature: 'Nat.rec : P 0 → (∀ k, P k → P (k + 1)) → ∀ n, P n',
            docstring: 'Applies the induction principle for the target variable.',
            vi_note: 'Tách mục tiêu thành 2 nhánh: trường hợp cơ sở n = 0 và bước quy nạp n = k + 1 với giả thiết quy nạp ih.',
          },
        ],
        vi_summary: 'Áp dụng quy nạp toán học trên n, tách bài toán thành 2 trường hợp: n = 0 và n = k + 1.',
        vi_detail: 'Giống hệt phương pháp quy nạp ở lớp 10–11: để chứng minh mệnh đề đúng với mọi số tự nhiên `n`, ta chỉ cần chứng minh nó đúng với `n = 0` (nhánh `zero`), và giả sử đúng với `k` (`ih : 0 + k = k`) để suy ra đúng với `k + 1` (nhánh `succ`).',
        has_state_change: true,
      },
      {
        line_num: 4,
        code_text: '  | zero =>',
        goal_before: 'case zero\n⊢ 0 + 0 = 0',
        goal_after: 'case zero\n⊢ 0 + 0 = 0',
        hover_items: [],
        vi_summary: 'Chọn xử lý nhánh cơ sở khi n = 0.',
        vi_detail: 'Khối `| zero =>` tập trung vào mục tiêu con đầu tiên: chứng minh `0 + 0 = 0`.',
        has_state_change: false,
      },
      {
        line_num: 5,
        code_text: '    rfl',
        goal_before: 'case zero\n⊢ 0 + 0 = 0',
        goal_after: 'case succ\nk : ℕ\nih : 0 + k = k\n⊢ 0 + (k + 1) = k + 1',
        hover_items: [
          {
            token: 'rfl',
            kind: 'tactic',
            type_signature: 'Eq.refl : ∀ {α} (a : α), a = a',
            docstring: 'Closes goals of the form a = b where a and b are definitionally equal.',
            vi_note: 'Vì 0 + 0 rút gọn theo định nghĩa thành 0, hai vế đồng nhất nên rfl đóng xong nhánh cơ sở.',
          },
        ],
        vi_summary: 'Đóng nhánh cơ sở 0 + 0 = 0 nhờ tính phản xạ (hai vế bằng nhau theo định nghĩa).',
        vi_detail: 'Theo định nghĩa phép cộng trên `ℕ`, `a + 0` chính là `a`, do đó `0 + 0` tự động rút gọn thành `0`. Mục tiêu trở thành `0 = 0`, được `rfl` chứng minh ngay lập tức và chuyển sang nhánh `succ`.',
        has_state_change: true,
      },
      {
        line_num: 6,
        code_text: '  | succ k ih =>',
        goal_before: 'case succ\nk : ℕ\nih : 0 + k = k\n⊢ 0 + (k + 1) = k + 1',
        goal_after: 'case succ\nk : ℕ\nih : 0 + k = k\n⊢ 0 + (k + 1) = k + 1',
        hover_items: [],
        vi_summary: 'Bước vào nhánh quy nạp với số tự nhiên k và giả thiết quy nạp ih : 0 + k = k.',
        vi_detail: 'Ta đặt tên biến là `k` và giả thiết quy nạp là `ih` (viết tắt của induction hypothesis). Mục tiêu bây giờ là chứng minh `0 + (k + 1) = k + 1`.',
        has_state_change: false,
      },
      {
        line_num: 7,
        code_text: '    rw [Nat.add_succ]',
        goal_before: 'k : ℕ\nih : 0 + k = k\n⊢ 0 + (k + 1) = k + 1',
        goal_after: 'k : ℕ\nih : 0 + k = k\n⊢ (0 + k) + 1 = k + 1',
        hover_items: [
          {
            token: 'rw',
            kind: 'tactic',
            type_signature: 'rw [thm] : rewrite goal using equality',
            docstring: 'Replaces occurrences of the LHS of an equality with its RHS.',
            vi_note: 'Biến đổi biểu thức trong mục tiêu bằng cách thay vế trái bằng vế phải.',
          },
          {
            token: 'Nat.add_succ',
            kind: 'theorem',
            type_signature: 'Nat.add_succ (n m : ℕ) : n + (m + 1) = (n + m) + 1',
            docstring: 'Definitional unfolding of addition on a successor.',
            vi_note: 'Đưa phép cộng 1 ra ngoài dấu ngoặc để làm lộ ra biểu thức 0 + k.',
          },
        ],
        vi_summary: 'Đưa dấu + 1 ra ngoài ngoặc ở vế trái: biến 0 + (k + 1) thành (0 + k) + 1.',
        vi_detail: 'Nhìn vào mục tiêu trước dòng lệnh là `0 + (k + 1) = k + 1`, ta chưa thấy cụm `0 + k` nằm riêng để dùng giả thiết `ih`. Bổ đề `Nat.add_succ` chuyển `0 + (k + 1)` thành `(0 + k) + 1`, mở đường cho bước thay thế tiếp theo.',
        has_state_change: true,
      },
      {
        line_num: 8,
        code_text: '    rw [ih]',
        goal_before: 'k : ℕ\nih : 0 + k = k\n⊢ (0 + k) + 1 = k + 1',
        goal_after: 'goals accomplished',
        hover_items: [
          {
            token: 'rw',
            kind: 'tactic',
            type_signature: 'rw [ih] : rewrite using local hypothesis ih',
            docstring: 'Rewrites and automatically closes trivial reflexive goals.',
            vi_note: 'Thay 0 + k bằng k; mục tiêu thành k + 1 = k + 1 và được tự động đóng.',
          },
        ],
        vi_summary: 'Thay thế 0 + k bằng k nhờ giả thiết quy nạp ih, hoàn tất toàn bộ chứng minh.',
        vi_detail: 'Khi thay `0 + k` bằng `k`, mục tiêu trở thành `k + 1 = k + 1`. Tactic `rw` trong Lean 4 tự động gọi `rfl` ở cuối nếu hai vế đã giống hệt nhau, do đó không còn mục tiêu nào sót lại (`goals accomplished`).',
        has_state_change: true,
      },
    ],
  },
  {
    title: 'Bài 2: Tính giao hoán của phép cộng số tự nhiên',
    topic: 'Số học',
    difficulty: 'Trung bình',
    raw_code: `-- Bài 2: Chứng minh a + b = b + a trên tập số tự nhiên ℕ
theorem nat_add_comm (a b : ℕ) : a + b = b + a := by
  induction b with
  | zero =>
    rw [Nat.add_zero]
    rw [Nat.zero_add]
  | succ k ih =>
    rw [Nat.add_succ]
    rw [ih]
    rw [Nat.succ_add]`,
    annotations: [
      {
        line_num: 1,
        code_text: '-- Bài 2: Chứng minh a + b = b + a trên tập số tự nhiên ℕ',
        goal_before: null,
        goal_after: null,
        hover_items: [],
        vi_summary: 'Chú thích tiêu đề bài toán giao hoán phép cộng.',
        vi_detail: 'Mô tả tính chất giao hoán quen thuộc `a + b = b + a` sẽ được chứng minh chặt chẽ từ tiên đề Peano.',
        has_state_change: false,
      },
      {
        line_num: 2,
        code_text: 'theorem nat_add_comm (a b : ℕ) : a + b = b + a := by',
        goal_before: 'Chưa mở khối chứng minh',
        goal_after: 'a b : ℕ\n⊢ a + b = b + a',
        hover_items: [
          {
            token: 'ℕ',
            kind: 'symbol',
            type_signature: 'Nat : Type',
            docstring: 'Natural numbers {0, 1, 2, ...}.',
            vi_note: 'Hai biến a, b đều thuộc tập số tự nhiên ℕ.',
          },
          {
            token: 'by',
            kind: 'tactic',
            type_signature: 'tactic mode initiator',
            docstring: 'Starts interactive tactic proof.',
            vi_note: 'Bắt đầu chứng minh với 2 giả thiết a, b và mục tiêu a + b = b + a.',
          },
        ],
        vi_summary: 'Thiết lập hai biến a, b : ℕ và mục tiêu cần chứng minh a + b = b + a.',
        vi_detail: 'Cả `a` và `b` được đưa vào ngữ cảnh ban đầu. Ta sẽ cố định `a` và chạy quy nạp theo `b`.',
        has_state_change: true,
      },
      {
        line_num: 3,
        code_text: '  induction b with',
        goal_before: 'a b : ℕ\n⊢ a + b = b + a',
        goal_after: 'case zero\na : ℕ\n⊢ a + 0 = 0 + a\n\ncase succ\na k : ℕ\nih : a + k = k + a\n⊢ a + (k + 1) = (k + 1) + a',
        hover_items: [
          {
            token: 'induction',
            kind: 'tactic',
            type_signature: 'Nat.rec on b',
            docstring: 'Performs mathematical induction on b.',
            vi_note: 'Tách thành nhánh b = 0 và nhánh b = k + 1 kèm giả thiết quy nạp ih : a + k = k + a.',
          },
        ],
        vi_summary: 'Chạy quy nạp theo b, tạo hai mục tiêu con cho b = 0 và b = k + 1.',
        vi_detail: 'Ở bước quy nạp, ta có giả thiết quy nạp `ih : a + k = k + a` sẵn sàng để hoán đổi vị trí `a` và `k`.',
        has_state_change: true,
      },
      {
        line_num: 4,
        code_text: '  | zero =>',
        goal_before: 'a : ℕ\n⊢ a + 0 = 0 + a',
        goal_after: 'a : ℕ\n⊢ a + 0 = 0 + a',
        hover_items: [],
        vi_summary: 'Bắt đầu xử lý trường hợp cơ sở b = 0.',
        vi_detail: 'Cần chứng minh `a + 0 = 0 + a`.',
        has_state_change: false,
      },
      {
        line_num: 5,
        code_text: '    rw [Nat.add_zero]',
        goal_before: 'a : ℕ\n⊢ a + 0 = 0 + a',
        goal_after: 'a : ℕ\n⊢ a = 0 + a',
        hover_items: [
          {
            token: 'Nat.add_zero',
            kind: 'theorem',
            type_signature: 'Nat.add_zero (n : ℕ) : n + 0 = n',
            docstring: 'Adding zero on the right yields the same number.',
            vi_note: 'Rút gọn vế trái a + 0 thành a.',
          },
        ],
        vi_summary: 'Rút gọn biểu thức a + 0 ở vế trái thành a.',
        vi_detail: 'Sau khi dùng `Nat.add_zero`, vế trái chỉ còn `a`. Mục tiêu biến đổi từ `a + 0 = 0 + a` thành `a = 0 + a`.',
        has_state_change: true,
      },
      {
        line_num: 6,
        code_text: '    rw [Nat.zero_add]',
        goal_before: 'a : ℕ\n⊢ a = 0 + a',
        goal_after: 'case succ\na k : ℕ\nih : a + k = k + a\n⊢ a + (k + 1) = (k + 1) + a',
        hover_items: [
          {
            token: 'Nat.zero_add',
            kind: 'theorem',
            type_signature: 'Nat.zero_add (n : ℕ) : 0 + n = n',
            docstring: 'Adding zero on the left yields the same number.',
            vi_note: 'Rút gọn vế phải 0 + a thành a, hoàn tất nhánh zero.',
          },
        ],
        vi_summary: 'Rút gọn 0 + a ở vế phải thành a, đóng xong nhánh cơ sở.',
        vi_detail: 'Vế phải `0 + a` biến thành `a`, mục tiêu thành `a = a` và tự động được đóng. Ta chuyển sang nhánh `succ`.',
        has_state_change: true,
      },
      {
        line_num: 7,
        code_text: '  | succ k ih =>',
        goal_before: 'a k : ℕ\nih : a + k = k + a\n⊢ a + (k + 1) = (k + 1) + a',
        goal_after: 'a k : ℕ\nih : a + k = k + a\n⊢ a + (k + 1) = (k + 1) + a',
        hover_items: [],
        vi_summary: 'Vào nhánh quy nạp với giả thiết ih : a + k = k + a.',
        vi_detail: 'Mục tiêu là chứng minh `a + (k + 1) = (k + 1) + a`.',
        has_state_change: false,
      },
      {
        line_num: 8,
        code_text: '    rw [Nat.add_succ]',
        goal_before: 'a k : ℕ\nih : a + k = k + a\n⊢ a + (k + 1) = (k + 1) + a',
        goal_after: 'a k : ℕ\nih : a + k = k + a\n⊢ (a + k) + 1 = (k + 1) + a',
        hover_items: [
          {
            token: 'Nat.add_succ',
            kind: 'theorem',
            type_signature: 'Nat.add_succ (n m : ℕ) : n + (m + 1) = (n + m) + 1',
            docstring: 'Moves successor out of the right addend.',
            vi_note: 'Biến đổi a + (k + 1) thành (a + k) + 1.',
          },
        ],
        vi_summary: 'Tách + 1 ra ngoài ở vế trái để làm xuất hiện cụm a + k.',
        vi_detail: 'Bước này giúp vế trái khớp chính xác với vế trái của giả thiết quy nạp `ih : a + k = k + a`.',
        has_state_change: true,
      },
      {
        line_num: 9,
        code_text: '    rw [ih]',
        goal_before: 'a k : ℕ\nih : a + k = k + a\n⊢ (a + k) + 1 = (k + 1) + a',
        goal_after: 'a k : ℕ\nih : a + k = k + a\n⊢ (k + a) + 1 = (k + 1) + a',
        hover_items: [
          {
            token: 'rw',
            kind: 'tactic',
            type_signature: 'rw [ih]',
            docstring: 'Replaces a + k with k + a.',
            vi_note: 'Hoán đổi a + k thành k + a ở vế trái bằng giả thiết quy nạp.',
          },
        ],
        vi_summary: 'Thay a + k bằng k + a nhờ giả thiết quy nạp ih.',
        vi_detail: 'Vế trái trở thành `(k + a) + 1`, rất gần với vế phải `(k + 1) + a`. Ta chỉ cần chuyển dấu `+ 1` vào số hạng `k`.',
        has_state_change: true,
      },
      {
        line_num: 10,
        code_text: '    rw [Nat.succ_add]',
        goal_before: 'a k : ℕ\nih : a + k = k + a\n⊢ (k + a) + 1 = (k + 1) + a',
        goal_after: 'goals accomplished',
        hover_items: [
          {
            token: 'Nat.succ_add',
            kind: 'theorem',
            type_signature: 'Nat.succ_add (n m : ℕ) : (n + 1) + m = (n + m) + 1',
            docstring: 'Relates successor on the left addend to successor of the sum.',
            vi_note: 'Biến (k + 1) + a thành (k + a) + 1, làm hai vế khớp hệt nhau.',
          },
        ],
        vi_summary: 'Biến đổi vế phải (k + 1) + a thành (k + a) + 1, hoàn tất chứng minh!',
        vi_detail: 'Định lý `Nat.succ_add` khớp với `(k + 1) + a` ở vế phải và thay nó bằng `(k + a) + 1`. Hai vế đồng nhất và chứng minh kết thúc.',
        has_state_change: true,
      },
    ],
  },
  {
    title: 'Bài 3: Tổng hai số chẵn là số chẵn (Lượng từ ∃)',
    topic: 'Số học',
    difficulty: 'Cơ bản',
    raw_code: `-- Bài 3: Nếu m và n là số chẵn thì m + n cũng là số chẵn
theorem even_add_even (m n : ℤ)
    (hm : ∃ k : ℤ, m = 2 * k)
    (hn : ∃ j : ℤ, n = 2 * j) :
    ∃ r : ℤ, m + n = 2 * r := by
  rcases hm with ⟨k, hk⟩
  rcases hn with ⟨j, hj⟩
  use k + j
  rw [hk, hj]
  ring`,
    annotations: [
      {
        line_num: 1,
        code_text: '-- Bài 3: Nếu m và n là số chẵn thì m + n cũng là số chẵn',
        goal_before: null,
        goal_after: null,
        hover_items: [],
        vi_summary: 'Chú thích đề bài toán về số chẵn trên tập số nguyên.',
        vi_detail: 'Định nghĩa số chẵn bằng lượng từ tồn tại: `m` chẵn nghĩa là `∃ k : ℤ, m = 2 * k`.',
        has_state_change: false,
      },
      {
        line_num: 5,
        code_text: '    ∃ r : ℤ, m + n = 2 * r := by',
        goal_before: 'Chưa mở khối chứng minh',
        goal_after: 'm n : ℤ\nhm : ∃ k, m = 2 * k\nhn : ∃ j, n = 2 * j\n⊢ ∃ r, m + n = 2 * r',
        hover_items: [
          {
            token: '∃',
            kind: 'symbol',
            type_signature: 'Exists : (α → Prop) → Prop',
            docstring: 'Existential quantifier.',
            vi_note: 'Cần chỉ ra một số nguyên r cụ thể sao cho m + n = 2 * r.',
          },
          {
            token: 'ℤ',
            kind: 'symbol',
            type_signature: 'Int : Type',
            docstring: 'The type of integers.',
            vi_note: 'Tập số nguyên ℤ.',
          },
        ],
        vi_summary: 'Mở khối chứng minh với hai giả thiết tồn tại hm, hn và mục tiêu tồn tại r.',
        vi_detail: 'Ta biết tồn tại `k` để `m = 2k` và tồn tại `j` để `n = 2j`. Để chứng minh `m + n` chẵn, ta phải tìm ra một "nhân chứng" `r` thích hợp.',
        has_state_change: true,
      },
      {
        line_num: 6,
        code_text: '  rcases hm with ⟨k, hk⟩',
        goal_before: 'm n : ℤ\nhm : ∃ k, m = 2 * k\nhn : ∃ j, n = 2 * j\n⊢ ∃ r, m + n = 2 * r',
        goal_after: 'm n k : ℤ\nhk : m = 2 * k\nhn : ∃ j, n = 2 * j\n⊢ ∃ r, m + n = 2 * r',
        hover_items: [
          {
            token: 'rcases',
            kind: 'tactic',
            type_signature: 'rcases h with ⟨x, hx⟩',
            docstring: 'Destructures an existential hypothesis into witness and proof.',
            vi_note: 'Giải nén giả thiết tồn tại hm thành biến nguyên k và đẳng thức hk : m = 2 * k.',
          },
        ],
        vi_summary: 'Lấy ra số nguyên k và đẳng thức hk : m = 2 * k từ giả thiết hm.',
        vi_detail: 'Khi giả thiết có dạng `∃ k, P k`, ta không thể trực tiếp lấy `k` ra tính toán. Tactic `rcases hm with ⟨k, hk⟩` giống câu "Vì m chẵn nên tồn tại k ∈ ℤ sao cho m = 2k" trong bài giải tự luận.',
        has_state_change: true,
      },
      {
        line_num: 7,
        code_text: '  rcases hn with ⟨j, hj⟩',
        goal_before: 'm n k : ℤ\nhk : m = 2 * k\nhn : ∃ j, n = 2 * j\n⊢ ∃ r, m + n = 2 * r',
        goal_after: 'm n k j : ℤ\nhk : m = 2 * k\nhj : n = 2 * j\n⊢ ∃ r, m + n = 2 * r',
        hover_items: [
          {
            token: 'rcases',
            kind: 'tactic',
            type_signature: 'rcases hn with ⟨j, hj⟩',
            docstring: 'Extracts witness j and equality hj.',
            vi_note: 'Giải nén giả thiết hn thành số nguyên j và đẳng thức hj : n = 2 * j.',
          },
        ],
        vi_summary: 'Lấy ra số nguyên j và đẳng thức hj : n = 2 * j từ giả thiết hn.',
        vi_detail: 'Bây giờ trong ngữ cảnh ta có đủ cả hai biểu diễn `m = 2 * k` và `n = 2 * j`. Ta dễ dàng nhẩm được `m + n = 2 * (k + j)`.',
        has_state_change: true,
      },
      {
        line_num: 8,
        code_text: '  use k + j',
        goal_before: 'm n k j : ℤ\nhk : m = 2 * k\nhj : n = 2 * j\n⊢ ∃ r, m + n = 2 * r',
        goal_after: 'm n k j : ℤ\nhk : m = 2 * k\nhj : n = 2 * j\n⊢ m + n = 2 * (k + j)',
        hover_items: [
          {
            token: 'use',
            kind: 'tactic',
            type_signature: 'use witness : eliminates ∃ in goal',
            docstring: 'Supplies a witness for an existential goal.',
            vi_note: 'Chọn r = k + j để bỏ lượng từ ∃ ở mục tiêu.',
          },
        ],
        vi_summary: 'Chọn r = k + j, biến mục tiêu tồn tại thành đẳng thức cụ thể m + n = 2 * (k + j).',
        vi_detail: 'Lượng từ `∃ r` ở mục tiêu biến mất ngay sau khi ta chỉ rõ giá trị `k + j`. Bây giờ bài toán quy về chứng minh một đẳng thức đại số đơn thuần.',
        has_state_change: true,
      },
      {
        line_num: 9,
        code_text: '  rw [hk, hj]',
        goal_before: 'm n k j : ℤ\nhk : m = 2 * k\nhj : n = 2 * j\n⊢ m + n = 2 * (k + j)',
        goal_after: 'm n k j : ℤ\nhk : m = 2 * k\nhj : n = 2 * j\n⊢ 2 * k + 2 * j = 2 * (k + j)',
        hover_items: [
          {
            token: 'rw',
            kind: 'tactic',
            type_signature: 'rw [hk, hj]',
            docstring: 'Rewrites m using hk and n using hj sequentially.',
            vi_note: 'Thay m bởi 2 * k và n bởi 2 * j trong mục tiêu.',
          },
        ],
        vi_summary: 'Thế đồng thời m = 2 * k và n = 2 * j vào vế trái của mục tiêu.',
        vi_detail: 'Mục tiêu trở thành `2 * k + 2 * j = 2 * (k + j)` — đây chính là tính chất phân phối của phép nhân đối với phép cộng.',
        has_state_change: true,
      },
      {
        line_num: 10,
        code_text: '  ring',
        goal_before: 'm n k j : ℤ\nhk : m = 2 * k\nhj : n = 2 * j\n⊢ 2 * k + 2 * j = 2 * (k + j)',
        goal_after: 'goals accomplished',
        hover_items: [
          {
            token: 'ring',
            kind: 'tactic',
            type_signature: 'ring : commutative ring decision procedure',
            docstring: 'Proves identities in commutative rings by normalizing polynomials.',
            vi_note: 'Tự động chuẩn hóa đa thức hai vế trên tập số nguyên ℤ và hoàn tất chứng minh.',
          },
        ],
        vi_summary: 'Dùng tactic ring để tự động xác nhận đẳng thức đại số 2 * k + 2 * j = 2 * (k + j).',
        vi_detail: 'Thay vì phải gọi thủ công định lý phân phối `mul_add`, tactic `ring` tự động rút gọn mọi đẳng thức đa thức đúng trên vành giao hoán `ℤ` chỉ trong một lệnh.',
        has_state_change: true,
      },
    ],
  },
  {
    title: 'Bài 4: Bình phương số lẻ luôn là số lẻ',
    topic: 'Số học',
    difficulty: 'Trung bình',
    raw_code: `-- Bài 4: Nếu n = 2k + 1 thì n^2 cũng có dạng 2m + 1
theorem odd_sq_odd (n : ℤ) (h : ∃ k : ℤ, n = 2 * k + 1) :
    ∃ m : ℤ, n ^ 2 = 2 * m + 1 := by
  rcases h with ⟨k, hk⟩
  use 2 * k ^ 2 + 2 * k
  rw [hk]
  ring`,
    annotations: [
      {
        line_num: 3,
        code_text: '    ∃ m : ℤ, n ^ 2 = 2 * m + 1 := by',
        goal_before: 'Chưa mở khối chứng minh',
        goal_after: 'n : ℤ\nh : ∃ k, n = 2 * k + 1\n⊢ ∃ m, n ^ 2 = 2 * m + 1',
        hover_items: [
          {
            token: '∃',
            kind: 'symbol',
            type_signature: 'Exists : (ℤ → Prop) → Prop',
            docstring: 'Existential quantifier over integers.',
            vi_note: 'Mục tiêu cần tìm số nguyên m sao cho n² = 2m + 1.',
          },
        ],
        vi_summary: 'Mở khối chứng minh với giả thiết n là số lẻ và mục tiêu n² là số lẻ.',
        vi_detail: 'Ta nhẩm ngoài nháp: `(2k + 1)² = 4k² + 4k + 1 = 2(2k² + 2k) + 1`, vậy số nguyên `m` cần chọn chính là `2k² + 2k`.',
        has_state_change: true,
      },
      {
        line_num: 4,
        code_text: '  rcases h with ⟨k, hk⟩',
        goal_before: 'n : ℤ\nh : ∃ k, n = 2 * k + 1\n⊢ ∃ m, n ^ 2 = 2 * m + 1',
        goal_after: 'n k : ℤ\nhk : n = 2 * k + 1\n⊢ ∃ m, n ^ 2 = 2 * m + 1',
        hover_items: [
          {
            token: 'rcases',
            kind: 'tactic',
            type_signature: 'rcases h with ⟨k, hk⟩',
            docstring: 'Unpacks existential hypothesis h.',
            vi_note: 'Tách giả thiết h thành biến k : ℤ và đẳng thức hk : n = 2 * k + 1.',
          },
        ],
        vi_summary: 'Tách giả thiết h để lấy ra số nguyên k và đẳng thức n = 2 * k + 1.',
        vi_detail: 'Bây giờ `k` đã xuất hiện trong danh sách giả thiết nên ta có thể dùng `k` để xây dựng nhân chứng `m`.',
        has_state_change: true,
      },
      {
        line_num: 5,
        code_text: '  use 2 * k ^ 2 + 2 * k',
        goal_before: 'n k : ℤ\nhk : n = 2 * k + 1\n⊢ ∃ m, n ^ 2 = 2 * m + 1',
        goal_after: 'n k : ℤ\nhk : n = 2 * k + 1\n⊢ n ^ 2 = 2 * (2 * k ^ 2 + 2 * k) + 1',
        hover_items: [
          {
            token: 'use',
            kind: 'tactic',
            type_signature: 'use (2 * k ^ 2 + 2 * k)',
            docstring: 'Instantiates existential quantifier m.',
            vi_note: 'Gán giá trị m = 2k² + 2k vào mục tiêu.',
          },
        ],
        vi_summary: 'Chỉ định m = 2k² + 2k làm nhân chứng cho lượng từ tồn tại ∃ m.',
        vi_detail: 'Mục tiêu bỏ đi `∃ m` và trở thành đẳng thức cụ thể cần chứng minh: `n ^ 2 = 2 * (2 * k ^ 2 + 2 * k) + 1`.',
        has_state_change: true,
      },
      {
        line_num: 6,
        code_text: '  rw [hk]',
        goal_before: 'n k : ℤ\nhk : n = 2 * k + 1\n⊢ n ^ 2 = 2 * (2 * k ^ 2 + 2 * k) + 1',
        goal_after: 'n k : ℤ\nhk : n = 2 * k + 1\n⊢ (2 * k + 1) ^ 2 = 2 * (2 * k ^ 2 + 2 * k) + 1',
        hover_items: [
          {
            token: 'rw',
            kind: 'tactic',
            type_signature: 'rw [hk]',
            docstring: 'Substitutes n with 2 * k + 1.',
            vi_note: 'Thay n trong n ^ 2 bằng 2 * k + 1.',
          },
        ],
        vi_summary: 'Thay n bằng 2 * k + 1 vào vế trái của đẳng thức.',
        vi_detail: 'Cả hai vế giờ chỉ còn chứa duy nhất một biến `k`, trở thành hằng đẳng thức bậc hai quen thuộc.',
        has_state_change: true,
      },
      {
        line_num: 7,
        code_text: '  ring',
        goal_before: 'n k : ℤ\nhk : n = 2 * k + 1\n⊢ (2 * k + 1) ^ 2 = 2 * (2 * k ^ 2 + 2 * k) + 1',
        goal_after: 'goals accomplished',
        hover_items: [
          {
            token: 'ring',
            kind: 'tactic',
            type_signature: 'ring',
            docstring: 'Verifies polynomial equality on ℤ.',
            vi_note: 'Khai triển hằng đẳng thức và đóng mục tiêu.',
          },
        ],
        vi_summary: 'Khai triển đa thức hai vế bằng ring để hoàn tất chứng minh.',
        vi_detail: 'Tactic `ring` khai triển `(2k + 1)² = 4k² + 4k + 1` và thấy khớp hoàn toàn với vế phải `2(2k² + 2k) + 1`.',
        has_state_change: true,
      },
    ],
  },

  // =========================================================================
  // CHỦ ĐỀ 2: TẬP HỢP & LOGIC (3 bài học)
  // =========================================================================
  {
    title: 'Bài 5: Quy tắc tam đoạn luận & Phép kéo theo (→)',
    topic: 'Tập hợp & Logic',
    difficulty: 'Cơ bản',
    raw_code: `-- Bài 5: Tính bắc cầu của phép kéo theo: nếu P → Q và Q → R thì P → R
theorem imp_trans (P Q R : Prop)
    (hPQ : P → Q) (hQR : Q → R) : P → R := by
  intro hP
  have hQ : Q := hPQ hP
  exact hQR hQ`,
    annotations: [
      {
        line_num: 3,
        code_text: '    (hPQ : P → Q) (hQR : Q → R) : P → R := by',
        goal_before: 'Chưa mở khối chứng minh',
        goal_after: 'P Q R : Prop\nhPQ : P → Q\nhQR : Q → R\n⊢ P → R',
        hover_items: [
          {
            token: '→',
            kind: 'symbol',
            type_signature: 'P → R : Prop',
            docstring: 'Logical implication (also function type in Curry-Howard correspondence).',
            vi_note: 'Theo tương ứng Curry–Howard, chứng minh P → R giống như viết một hàm nhận chứng minh của P và trả về chứng minh của R.',
          },
        ],
        vi_summary: 'Khởi tạo bài toán với hai giả thiết kéo theo hPQ, hQR và mục tiêu P → R.',
        vi_detail: 'Để chứng minh một mệnh đề dạng kéo theo `P → R`, bước đầu tiên luôn là giả sử `P` đúng (`intro hP`) rồi dùng các giả thiết sẵn có để suy ra `R`.',
        has_state_change: true,
      },
      {
        line_num: 4,
        code_text: '  intro hP',
        goal_before: 'P Q R : Prop\nhPQ : P → Q\nhQR : Q → R\n⊢ P → R',
        goal_after: 'P Q R : Prop\nhPQ : P → Q\nhQR : Q → R\nhP : P\n⊢ R',
        hover_items: [
          {
            token: 'intro',
            kind: 'tactic',
            type_signature: 'intro hP : introduces antecedent of implication',
            docstring: 'Moves the premise of an implication from the goal into the local context.',
            vi_note: 'Đưa P từ vế trái của mục tiêu lên danh sách giả thiết với tên hP.',
          },
        ],
        vi_summary: 'Giả sử P đúng (thêm giả thiết hP : P), mục tiêu rút gọn chỉ còn R.',
        vi_detail: 'Hãy chú ý phần biến đổi trạng thái: giả thiết mới `hP : P` xuất hiện ở khung Sau dòng lệnh, còn mục tiêu rút gọn từ `P → R` xuống `R`.',
        has_state_change: true,
      },
      {
        line_num: 5,
        code_text: '  have hQ : Q := hPQ hP',
        goal_before: 'P Q R : Prop\nhPQ : P → Q\nhQR : Q → R\nhP : P\n⊢ R',
        goal_after: 'P Q R : Prop\nhPQ : P → Q\nhQR : Q → R\nhP : P\nhQ : Q\n⊢ R',
        hover_items: [
          {
            token: 'have',
            kind: 'tactic',
            type_signature: 'have hQ : Q := proof',
            docstring: 'Introduces a local intermediate fact into the context.',
            vi_note: 'Áp dụng hàm hPQ vào hP (Modus Ponens) để thu được kết quả trung gian hQ : Q.',
          },
        ],
        vi_summary: 'Suy ra bước trung gian hQ : Q bằng cách áp dụng giả thiết hPQ lên hP.',
        vi_detail: 'Vì `hPQ : P → Q` đóng vai trò như một hàm từ `P` sang `Q`, viết `hPQ hP` (tương đương quy tắc Modus Ponens) cho ta ngay một chứng minh của `Q`, lưu vào giả thiết mới `hQ`.',
        has_state_change: true,
      },
      {
        line_num: 6,
        code_text: '  exact hQR hQ',
        goal_before: 'P Q R : Prop\nhPQ : P → Q\nhQR : Q → R\nhP : P\nhQ : Q\n⊢ R',
        goal_after: 'goals accomplished',
        hover_items: [
          {
            token: 'exact',
            kind: 'tactic',
            type_signature: 'exact term',
            docstring: 'Closes the current goal with a term whose type matches the goal exactly.',
            vi_note: 'Biểu thức hQR hQ có kiểu đúng bằng R, nên đóng hoàn toàn mục tiêu.',
          },
        ],
        vi_summary: 'Áp dụng hQR lên hQ để thu được chính xác mục tiêu R và kết thúc chứng minh.',
        vi_detail: 'Vì `hQR : Q → R` và `hQ : Q`, biểu thức `hQR hQ` có kiểu là `R`, khớp hoàn toàn với mục tiêu `⊢ R`.',
        has_state_change: true,
      },
    ],
  },
  {
    title: 'Bài 6: Tính giao hoán của giao hai tập hợp (A ∩ B ⊆ B ∩ A)',
    topic: 'Tập hợp & Logic',
    difficulty: 'Cơ bản',
    raw_code: `-- Bài 6: Mọi phần tử thuộc A ∩ B đều thuộc B ∩ A
theorem inter_subset_swap {α : Type} (A B : Set α) :
    A ∩ B ⊆ B ∩ A := by
  intro x hx
  rcases hx with ⟨hxA, hxB⟩
  constructor
  · exact hxB
  · exact hxA`,
    annotations: [
      {
        line_num: 3,
        code_text: '    A ∩ B ⊆ B ∩ A := by',
        goal_before: 'Chưa mở khối chứng minh',
        goal_after: 'α : Type\nA B : Set α\n⊢ A ∩ B ⊆ B ∩ A',
        hover_items: [
          {
            token: '∩',
            kind: 'symbol',
            type_signature: 'Inter.inter : Set α → Set α → Set α',
            docstring: 'Set intersection: x ∈ A ∩ B ↔ x ∈ A ∧ x ∈ B.',
            vi_note: 'Giao của hai tập hợp A và B.',
          },
          {
            token: '⊆',
            kind: 'symbol',
            type_signature: 'HasSubset.Subset : Set α → Set α → Prop',
            docstring: 'A ⊆ B is defined as ∀ x, x ∈ A → x ∈ B.',
            vi_note: 'Định nghĩa tập con: với mọi x, nếu x ∈ A ∩ B thì x ∈ B ∩ A.',
          },
        ],
        vi_summary: 'Khởi tạo mục tiêu chứng minh tập con A ∩ B ⊆ B ∩ A.',
        vi_detail: 'Nhớ rằng trong lý thuyết tập hợp (và trong Lean 4), `X ⊆ Y` thực chất được định nghĩa là `∀ x, x ∈ X → x ∈ Y`. Vì thế ta dùng `intro` để lấy một phần tử `x` bất kỳ thuộc vế trái.',
        has_state_change: true,
      },
      {
        line_num: 4,
        code_text: '  intro x hx',
        goal_before: 'α : Type\nA B : Set α\n⊢ A ∩ B ⊆ B ∩ A',
        goal_after: 'α : Type\nA B : Set α\nx : α\nhx : x ∈ A ∩ B\n⊢ x ∈ B ∩ A',
        hover_items: [
          {
            token: 'intro',
            kind: 'tactic',
            type_signature: 'intro x hx',
            docstring: 'Unfolds subset definition and introduces element x and membership proof hx.',
            vi_note: 'Tự động bung định nghĩa ⊆ để lấy x : α và giả thiết hx : x ∈ A ∩ B.',
          },
        ],
        vi_summary: 'Lấy phần tử bất kỳ x và giả sử x ∈ A ∩ B; mục tiêu trở thành x ∈ B ∩ A.',
        vi_detail: 'Hai giả thiết mới `x : α` và `hx : x ∈ A ∩ B` được đưa vào ngữ cảnh. Ta cần chứng minh `x ∈ B ∩ A`, tức là `x ∈ B ∧ x ∈ A`.',
        has_state_change: true,
      },
      {
        line_num: 5,
        code_text: '  rcases hx with ⟨hxA, hxB⟩',
        goal_before: 'α : Type\nA B : Set α\nx : α\nhx : x ∈ A ∩ B\n⊢ x ∈ B ∩ A',
        goal_after: 'α : Type\nA B : Set α\nx : α\nhxA : x ∈ A\nhxB : x ∈ B\n⊢ x ∈ B ∩ A',
        hover_items: [
          {
            token: 'rcases',
            kind: 'tactic',
            type_signature: 'rcases hx with ⟨hxA, hxB⟩',
            docstring: 'Splits membership in intersection into both conjuncts.',
            vi_note: 'Tách x ∈ A ∩ B thành hai giả thiết riêng: hxA : x ∈ A và hxB : x ∈ B.',
          },
        ],
        vi_summary: 'Phân rã giả thiết x ∈ A ∩ B thành hai giả thiết riêng biệt: x ∈ A và x ∈ B.',
        vi_detail: 'Vì `x ∈ A ∩ B` tương đương với `x ∈ A ∧ x ∈ B`, lệnh `rcases` giúp tách ngay thành `hxA` và `hxB` để dùng cho hai nhánh sau.',
        has_state_change: true,
      },
      {
        line_num: 6,
        code_text: '  constructor',
        goal_before: 'α : Type\nA B : Set α\nx : α\nhxA : x ∈ A\nhxB : x ∈ B\n⊢ x ∈ B ∩ A',
        goal_after: 'case left\nα : Type\nA B : Set α\nx : α\nhxA : x ∈ A\nhxB : x ∈ B\n⊢ x ∈ B\n\ncase right\n⊢ x ∈ A',
        hover_items: [
          {
            token: 'constructor',
            kind: 'tactic',
            type_signature: 'And.intro : P → Q → P ∧ Q',
            docstring: 'Splits a conjunction goal into two subgoals.',
            vi_note: 'Tách mục tiêu x ∈ B ∩ A thành 2 mục tiêu con: chứng minh x ∈ B và chứng minh x ∈ A.',
          },
        ],
        vi_summary: 'Tách mục tiêu x ∈ B ∩ A thành 2 mục tiêu con: x ∈ B và x ∈ A.',
        vi_detail: 'Dấu chấm tập trung `·` ở hai dòng tiếp theo giúp Lean biết dòng nào giải quyết mục tiêu con nào một cách gọn gàng, rõ ràng.',
        has_state_change: true,
      },
      {
        line_num: 7,
        code_text: '  · exact hxB',
        goal_before: 'case left\nα : Type\nA B : Set α\nx : α\nhxA : x ∈ A\nhxB : x ∈ B\n⊢ x ∈ B',
        goal_after: 'case right\nα : Type\nA B : Set α\nx : α\nhxA : x ∈ A\nhxB : x ∈ B\n⊢ x ∈ A',
        hover_items: [
          {
            token: 'exact',
            kind: 'tactic',
            type_signature: 'exact hxB',
            docstring: 'Closes subgoal x ∈ B using hypothesis hxB.',
            vi_note: 'Hoàn thành mục tiêu con đầu tiên bằng giả thiết hxB.',
          },
        ],
        vi_summary: 'Chứng minh nhánh thứ nhất (x ∈ B) bằng đúng giả thiết hxB.',
        vi_detail: 'Nhánh trái được đóng ngay lập tức, chuyển sang nhánh phải `⊢ x ∈ A`.',
        has_state_change: true,
      },
      {
        line_num: 8,
        code_text: '  · exact hxA',
        goal_before: 'case right\nα : Type\nA B : Set α\nx : α\nhxA : x ∈ A\nhxB : x ∈ B\n⊢ x ∈ A',
        goal_after: 'goals accomplished',
        hover_items: [
          {
            token: 'exact',
            kind: 'tactic',
            type_signature: 'exact hxA',
            docstring: 'Closes subgoal x ∈ A using hypothesis hxA.',
            vi_note: 'Hoàn thành mục tiêu con cuối cùng bằng giả thiết hxA.',
          },
        ],
        vi_summary: 'Chứng minh nhánh thứ hai (x ∈ A) bằng giả thiết hxA, hoàn tất bài toán.',
        vi_detail: 'Cả hai điều kiện của `x ∈ B ∩ A` đều đã được chứng minh xong.',
        has_state_change: true,
      },
    ],
  },
  {
    title: 'Bài 7: Định luật De Morgan cho phép phủ định (¬(P ∨ Q) ↔ ¬P ∧ ¬Q)',
    topic: 'Tập hợp & Logic',
    difficulty: 'Trung bình',
    raw_code: `-- Bài 7: Định luật De Morgan: phủ định của phép tuyển
theorem de_morgan_or (P Q : Prop) : ¬(P ∨ Q) ↔ ¬P ∧ ¬Q := by
  constructor
  · intro h
    constructor
    · intro hP
      exact h (Or.inl hP)
    · intro hQ
      exact h (Or.inr hQ)
  · rintro ⟨hnP, hnQ⟩ (hP | hQ)
    · exact hnP hP
    · exact hnQ hQ`,
    annotations: [
      {
        line_num: 2,
        code_text: 'theorem de_morgan_or (P Q : Prop) : ¬(P ∨ Q) ↔ ¬P ∧ ¬Q := by',
        goal_before: 'Chưa mở khối chứng minh',
        goal_after: 'P Q : Prop\n⊢ ¬(P ∨ Q) ↔ ¬P ∧ ¬Q',
        hover_items: [
          {
            token: '↔',
            kind: 'symbol',
            type_signature: 'Iff : Prop → Prop → Prop',
            docstring: 'Logical equivalence (if and only if).',
            vi_note: 'Mệnh đề tương đương hai chiều, cần chứng minh cả chiều thuận và chiều đảo.',
          },
          {
            token: '¬',
            kind: 'symbol',
            type_signature: 'Not (p : Prop) : Prop := p → False',
            docstring: 'Logical negation.',
            vi_note: 'Trong Lean 4, ¬P là viết tắt của P → False.',
          },
        ],
        vi_summary: 'Khởi tạo mục tiêu chứng minh định luật De Morgan dạng tương đương hai chiều.',
        vi_detail: 'Mục tiêu chính là phép tương đương `↔`. Theo đúng quy trình toán học, ta sẽ tách thành chiều thuận `(→)` và chiều đảo `(←)`.',
        has_state_change: true,
      },
      {
        line_num: 3,
        code_text: '  constructor',
        goal_before: 'P Q : Prop\n⊢ ¬(P ∨ Q) ↔ ¬P ∧ ¬Q',
        goal_after: 'case mp\nP Q : Prop\n⊢ ¬(P ∨ Q) → ¬P ∧ ¬Q\n\ncase mpr\nP Q : Prop\n⊢ ¬P ∧ ¬Q → ¬(P ∨ Q)',
        hover_items: [
          {
            token: 'constructor',
            kind: 'tactic',
            type_signature: 'Iff.intro : (a → b) → (b → a) → (a ↔ b)',
            docstring: 'Splits an iff goal into forward (mp) and backward (mpr) directions.',
            vi_note: 'Tách mục tiêu ↔ thành chiều thuận mp và chiều đảo mpr.',
          },
        ],
        vi_summary: 'Tách mệnh đề tương đương ↔ thành 2 chiều: chiều thuận (mp) và chiều đảo (mpr).',
        vi_detail: 'Trong Lean, chiều thuận gọi là `mp` (modus ponens) và chiều đảo gọi là `mpr` (modus ponens reverse).',
        has_state_change: true,
      },
      {
        line_num: 4,
        code_text: '  · intro h',
        goal_before: 'case mp\nP Q : Prop\n⊢ ¬(P ∨ Q) → ¬P ∧ ¬Q',
        goal_after: 'P Q : Prop\nh : ¬(P ∨ Q)\n⊢ ¬P ∧ ¬Q',
        hover_items: [
          {
            token: 'intro',
            kind: 'tactic',
            type_signature: 'intro h',
            docstring: 'Introduces ¬(P ∨ Q) as hypothesis h.',
            vi_note: 'Đưa giả thiết h : ¬(P ∨ Q) vào ngữ cảnh.',
          },
        ],
        vi_summary: 'Bắt đầu chiều thuận: giả sử h : ¬(P ∨ Q), cần chứng minh ¬P ∧ ¬Q.',
        vi_detail: 'Giả thiết `h : ¬(P ∨ Q)` thực chất là một hàm nhận chứng minh của `P ∨ Q` và trả về mâu thuẫn `False`.',
        has_state_change: true,
      },
      {
        line_num: 5,
        code_text: '    constructor',
        goal_before: 'P Q : Prop\nh : ¬(P ∨ Q)\n⊢ ¬P ∧ ¬Q',
        goal_after: 'case left\nP Q : Prop\nh : ¬(P ∨ Q)\n⊢ ¬P\n\ncase right\n⊢ ¬Q',
        hover_items: [
          {
            token: 'constructor',
            kind: 'tactic',
            type_signature: 'And.intro',
            docstring: 'Splits ¬P ∧ ¬Q into ¬P and ¬Q.',
            vi_note: 'Tách phép hội thành 2 mục tiêu con: ¬P và ¬Q.',
          },
        ],
        vi_summary: 'Tách mục tiêu ¬P ∧ ¬Q thành hai mục tiêu riêng: chứng minh ¬P và chứng minh ¬Q.',
        vi_detail: 'Để chứng minh `¬P` (tức `P → False`), ta giả sử `P` đúng rồi chỉ ra mâu thuẫn với `h`.',
        has_state_change: true,
      },
      {
        line_num: 6,
        code_text: '    · intro hP',
        goal_before: 'P Q : Prop\nh : ¬(P ∨ Q)\n⊢ ¬P',
        goal_after: 'P Q : Prop\nh : ¬(P ∨ Q)\nhP : P\n⊢ False',
        hover_items: [
          {
            token: 'intro',
            kind: 'tactic',
            type_signature: 'intro hP : unfolds ¬P as P → False',
            docstring: 'Assumes P to derive False.',
            vi_note: 'Vì ¬P là P → False, intro hP đưa hP : P vào giả thiết và đổi mục tiêu thành False.',
          },
        ],
        vi_summary: 'Phản chứng cho ¬P: giả sử hP : P, mục tiêu biến đổi thành tìm mâu thuẫn False.',
        vi_detail: 'Đây là điểm rất đẹp của Lean 4: phủ định `¬P` không cần quy tắc đặc biệt nào, nó đơn giản là hàm `P → False`.',
        has_state_change: true,
      },
      {
        line_num: 7,
        code_text: '      exact h (Or.inl hP)',
        goal_before: 'P Q : Prop\nh : ¬(P ∨ Q)\nhP : P\n⊢ False',
        goal_after: 'case right\nP Q : Prop\nh : ¬(P ∨ Q)\n⊢ ¬Q',
        hover_items: [
          {
            token: 'Or.inl',
            kind: 'function',
            type_signature: 'Or.inl : P → P ∨ Q',
            docstring: 'Constructs a proof of P ∨ Q from a proof of P.',
            vi_note: 'Từ hP : P suy ra Or.inl hP : P ∨ Q, sau đó áp dụng h để tạo False.',
          },
        ],
        vi_summary: 'Từ hP suy ra P ∨ Q bằng Or.inl, rồi áp dụng h để suy ra mâu thuẫn False.',
        vi_detail: 'Nhánh chứng minh `¬P` kết thúc. Hệ thống tự động chuyển sang nhánh kế tiếp `⊢ ¬Q`.',
        has_state_change: true,
      },
      {
        line_num: 8,
        code_text: '    · intro hQ',
        goal_before: 'P Q : Prop\nh : ¬(P ∨ Q)\n⊢ ¬Q',
        goal_after: 'P Q : Prop\nh : ¬(P ∨ Q)\nhQ : Q\n⊢ False',
        hover_items: [
          {
            token: 'intro',
            kind: 'tactic',
            type_signature: 'intro hQ',
            docstring: 'Assumes Q to derive False.',
            vi_note: 'Giả sử Q đúng để tìm mâu thuẫn.',
          },
        ],
        vi_summary: 'Phản chứng cho ¬Q: giả sử hQ : Q và cần dẫn về mâu thuẫn False.',
        vi_detail: 'Tương tự bước trước, ta thêm `hQ : Q` vào giả thiết.',
        has_state_change: true,
      },
      {
        line_num: 9,
        code_text: '      exact h (Or.inr hQ)',
        goal_before: 'P Q : Prop\nh : ¬(P ∨ Q)\nhQ : Q\n⊢ False',
        goal_after: 'case mpr\nP Q : Prop\n⊢ ¬P ∧ ¬Q → ¬(P ∨ Q)',
        hover_items: [
          {
            token: 'Or.inr',
            kind: 'function',
            type_signature: 'Or.inr : Q → P ∨ Q',
            docstring: 'Constructs a proof of P ∨ Q from a proof of Q.',
            vi_note: 'Tạo chứng minh P ∨ Q từ nhánh phải hQ : Q rồi áp dụng h.',
          },
        ],
        vi_summary: 'Tạo P ∨ Q từ hQ bằng Or.inr, dẫn ra mâu thuẫn và khép lại toàn bộ chiều thuận.',
        vi_detail: 'Chiều thuận đã chứng minh xong. Bây giờ chỉ còn chiều đảo `case mpr : ¬P ∧ ¬Q → ¬(P ∨ Q)`.',
        has_state_change: true,
      },
      {
        line_num: 10,
        code_text: '  · rintro ⟨hnP, hnQ⟩ (hP | hQ)',
        goal_before: 'case mpr\nP Q : Prop\n⊢ ¬P ∧ ¬Q → ¬(P ∨ Q)',
        goal_after: 'case inl\nP Q : Prop\nhnP : ¬P\nhnQ : ¬Q\nhP : P\n⊢ False\n\ncase inr\nhnP : ¬P\nhnQ : ¬Q\nhQ : Q\n⊢ False',
        hover_items: [
          {
            token: 'rcases',
            kind: 'tactic',
            type_signature: 'rintro pattern₁ pattern₂',
            docstring: 'Combines intro and rcases in a single concise step.',
            vi_note: 'Vừa tách ¬P ∧ ¬Q thành hnP, hnQ, vừa phân nhánh P ∨ Q thành hai trường hợp hP và hQ.',
          },
        ],
        vi_summary: 'Tách đồng thời giả thiết ¬P ∧ ¬Q và chia 2 trường hợp cho P ∨ Q.',
        vi_detail: 'Lệnh `rintro` kết hợp sức mạnh của `intro` và `rcases`: mẫu `⟨hnP, hnQ⟩` tách phép hội `∧`, còn mẫu `(hP | hQ)` tách phép tuyển `∨` thành 2 nhánh con độc lập.',
        has_state_change: true,
      },
      {
        line_num: 11,
        code_text: '    · exact hnP hP',
        goal_before: 'case inl\nP Q : Prop\nhnP : ¬P\nhnQ : ¬Q\nhP : P\n⊢ False',
        goal_after: 'case inr\nP Q : Prop\nhnP : ¬P\nhnQ : ¬Q\nhQ : Q\n⊢ False',
        hover_items: [
          {
            token: 'exact',
            kind: 'tactic',
            type_signature: 'hnP hP : False',
            docstring: 'Derives contradiction from ¬P and P.',
            vi_note: 'Kết hợp hnP : ¬P với hP : P để tạo mâu thuẫn False.',
          },
        ],
        vi_summary: 'Trường hợp 1 (có P): mâu thuẫn trực tiếp với hnP : ¬P.',
        vi_detail: 'Đóng xong nhánh `inl`, chuyển sang nhánh `inr` cuối cùng.',
        has_state_change: true,
      },
      {
        line_num: 12,
        code_text: '    · exact hnQ hQ',
        goal_before: 'case inr\nP Q : Prop\nhnP : ¬P\nhnQ : ¬Q\nhQ : Q\n⊢ False',
        goal_after: 'goals accomplished',
        hover_items: [
          {
            token: 'exact',
            kind: 'tactic',
            type_signature: 'hnQ hQ : False',
            docstring: 'Derives contradiction from ¬Q and Q.',
            vi_note: 'Kết hợp hnQ : ¬Q với hQ : Q để đóng nhánh cuối.',
          },
        ],
        vi_summary: 'Trường hợp 2 (có Q): mâu thuẫn với hnQ : ¬Q, hoàn tất định luật De Morgan!',
        vi_detail: 'Cả hai chiều tương đương đều đã được kiểm chứng hoàn hảo bởi nhân kiểm chứng (kernel) của Lean 4.',
        has_state_change: true,
      },
    ],
  },

  // =========================================================================
  // CHỦ ĐỀ 3: BẤT ĐẲNG THỨC (3 bài học)
  // =========================================================================
  {
    title: 'Bài 8: Bất đẳng thức AM-GM cơ bản (2ab ≤ a² + b²)',
    topic: 'Bất đẳng thức',
    difficulty: 'Cơ bản',
    raw_code: `-- Bài 8: Chứng minh 2*a*b ≤ a^2 + b^2 với mọi số thực a, b
theorem two_mul_le_sq_add_sq (a b : ℝ) :
    2 * a * b ≤ a ^ 2 + b ^ 2 := by
  have hsq : 0 ≤ (a - b) ^ 2 := sq_nonneg (a - b)
  have hexp : (a - b) ^ 2 = a ^ 2 - 2 * a * b + b ^ 2 := by
    ring
  rw [hexp] at hsq
  linarith`,
    annotations: [
      {
        line_num: 3,
        code_text: '    2 * a * b ≤ a ^ 2 + b ^ 2 := by',
        goal_before: 'Chưa mở khối chứng minh',
        goal_after: 'a b : ℝ\n⊢ 2 * a * b ≤ a ^ 2 + b ^ 2',
        hover_items: [
          {
            token: 'ℝ',
            kind: 'symbol',
            type_signature: 'Real : Type',
            docstring: 'The field of real numbers.',
            vi_note: 'Hai số thực a, b ∈ ℝ.',
          },
          {
            token: '≤',
            kind: 'symbol',
            type_signature: 'LE.le : ℝ → ℝ → Prop',
            docstring: 'Less than or equal to relation.',
            vi_note: 'Bất đẳng thức cần chứng minh.',
          },
        ],
        vi_summary: 'Thiết lập hai số thực a, b và mục tiêu chứng minh 2ab ≤ a² + b².',
        vi_detail: 'Ý tưởng kinh điển từ chương trình Toán THPT: xét hiệu `(a - b)² ≥ 0`, sau đó khai triển hằng đẳng thức và chuyển vế.',
        has_state_change: true,
      },
      {
        line_num: 4,
        code_text: '  have hsq : 0 ≤ (a - b) ^ 2 := sq_nonneg (a - b)',
        goal_before: 'a b : ℝ\n⊢ 2 * a * b ≤ a ^ 2 + b ^ 2',
        goal_after: 'a b : ℝ\nhsq : 0 ≤ (a - b) ^ 2\n⊢ 2 * a * b ≤ a ^ 2 + b ^ 2',
        hover_items: [
          {
            token: 'have',
            kind: 'tactic',
            type_signature: 'have hsq : 0 ≤ (a - b) ^ 2',
            docstring: 'Adds a proven inequality as a new hypothesis.',
            vi_note: 'Tạo giả thiết trung gian hsq : 0 ≤ (a - b)².',
          },
          {
            token: 'sq_nonneg',
            kind: 'theorem',
            type_signature: 'sq_nonneg (x : ℝ) : 0 ≤ x ^ 2',
            docstring: 'The square of any real number is non-negative.',
            vi_note: 'Định lý cơ bản trong Mathlib: bình phương của mọi số thực đều không âm.',
          },
        ],
        vi_summary: 'Thêm giả thiết mới hsq : 0 ≤ (a - b)² dựa trên tính chất bình phương không âm.',
        vi_detail: 'Quan sát khung Goal Diff: mục tiêu chưa thay đổi, nhưng danh sách giả thiết vừa có thêm một "vũ khí" quan trọng màu xanh lá là `hsq : 0 ≤ (a - b) ^ 2`.',
        has_state_change: true,
      },
      {
        line_num: 5,
        code_text: '  have hexp : (a - b) ^ 2 = a ^ 2 - 2 * a * b + b ^ 2 := by',
        goal_before: 'a b : ℝ\nhsq : 0 ≤ (a - b) ^ 2\n⊢ 2 * a * b ≤ a ^ 2 + b ^ 2',
        goal_after: 'a b : ℝ\nhsq : 0 ≤ (a - b) ^ 2\n⊢ (a - b) ^ 2 = a ^ 2 - 2 * a * b + b ^ 2',
        hover_items: [
          {
            token: 'have',
            kind: 'tactic',
            type_signature: 'have hexp : ... := by',
            docstring: 'Opens a subproof for an intermediate equality.',
            vi_note: 'Tạm chuyển mục tiêu sang chứng minh hằng đẳng thức khai triển của (a - b)².',
          },
        ],
        vi_summary: 'Tạo bổ đề cục bộ hexp để khai triển hằng đẳng thức (a - b)².',
        vi_detail: 'Khi viết `have hexp : ... := by`, Lean tạm đặt mục tiêu phụ là chứng minh hằng đẳng thức đó ở dòng tiếp theo.',
        has_state_change: true,
      },
      {
        line_num: 6,
        code_text: '    ring',
        goal_before: 'a b : ℝ\nhsq : 0 ≤ (a - b) ^ 2\n⊢ (a - b) ^ 2 = a ^ 2 - 2 * a * b + b ^ 2',
        goal_after: 'a b : ℝ\nhsq : 0 ≤ (a - b) ^ 2\nhexp : (a - b) ^ 2 = a ^ 2 - 2 * a * b + b ^ 2\n⊢ 2 * a * b ≤ a ^ 2 + b ^ 2',
        hover_items: [
          {
            token: 'ring',
            kind: 'tactic',
            type_signature: 'ring',
            docstring: 'Proves polynomial identity on ℝ.',
            vi_note: 'Chứng minh xong hexp và đưa hexp lên danh sách giả thiết.',
          },
        ],
        vi_summary: 'Hoàn tất bổ đề hexp bằng ring và đưa nó vào ngữ cảnh giả thiết.',
        vi_detail: 'Bây giờ ta quay lại mục tiêu ban đầu `2 * a * b ≤ a ^ 2 + b ^ 2`, với hai giả thiết mạnh mẽ là `hsq` và `hexp`.',
        has_state_change: true,
      },
      {
        line_num: 7,
        code_text: '  rw [hexp] at hsq',
        goal_before: 'a b : ℝ\nhsq : 0 ≤ (a - b) ^ 2\nhexp : (a - b) ^ 2 = a ^ 2 - 2 * a * b + b ^ 2\n⊢ 2 * a * b ≤ a ^ 2 + b ^ 2',
        goal_after: 'a b : ℝ\nhsq : 0 ≤ a ^ 2 - 2 * a * b + b ^ 2\nhexp : (a - b) ^ 2 = a ^ 2 - 2 * a * b + b ^ 2\n⊢ 2 * a * b ≤ a ^ 2 + b ^ 2',
        hover_items: [
          {
            token: 'rw',
            kind: 'tactic',
            type_signature: 'rw [hexp] at hsq',
            docstring: 'Rewrites inside hypothesis hsq instead of the goal.',
            vi_note: 'Từ khóa `at hsq` chỉ định việc thay thế diễn ra ngay trong giả thiết hsq.',
          },
        ],
        vi_summary: 'Thay (a - b)² bằng dạng khai triển ngay bên trong giả thiết hsq.',
        vi_detail: 'Giả thiết `hsq` biến đổi từ `0 ≤ (a - b) ^ 2` thành `0 ≤ a ^ 2 - 2 * a * b + b ^ 2`. Đây là bước chuẩn bị hoàn hảo để chuyển vế `-2*a*b`.',
        has_state_change: true,
      },
      {
        line_num: 8,
        code_text: '  linarith',
        goal_before: 'a b : ℝ\nhsq : 0 ≤ a ^ 2 - 2 * a * b + b ^ 2\nhexp : (a - b) ^ 2 = a ^ 2 - 2 * a * b + b ^ 2\n⊢ 2 * a * b ≤ a ^ 2 + b ^ 2',
        goal_after: 'goals accomplished',
        hover_items: [
          {
            token: 'linarith',
            kind: 'tactic',
            type_signature: 'linarith : linear arithmetic solver',
            docstring: 'Solves linear inequalities from local hypotheses.',
            vi_note: 'Chuyển vế -2ab từ hsq sang vế trái để suy ra ngay 2ab ≤ a² + b².',
          },
        ],
        vi_summary: 'Dùng linarith chuyển vế bất đẳng thức trong hsq để hoàn tất chứng minh!',
        vi_detail: 'Tactic `linarith` xem `a ^ 2`, `b ^ 2`, và `a * b` như các ẩn tuyến tính độc lập; từ `0 ≤ X - 2Y + Z`, nó suy ra ngay `2Y ≤ X + Z` và đóng bài toán.',
        has_state_change: true,
      },
    ],
  },
  {
    title: 'Bài 9: Tính đơn điệu và chuỗi bất đẳng thức với calc',
    topic: 'Bất đẳng thức',
    difficulty: 'Trung bình',
    raw_code: `-- Bài 9: Nếu a ≤ b và c ≤ d thì a + c ≤ b + d (trình bày bằng calc)
theorem add_le_add_calc (a b c d : ℝ)
    (h1 : a ≤ b) (h2 : c ≤ d) : a + c ≤ b + d := by
  calc
    a + c ≤ b + c := add_le_add_right h1 c
    _ ≤ b + d := add_le_add_left h2 b`,
    annotations: [
      {
        line_num: 3,
        code_text: '    (h1 : a ≤ b) (h2 : c ≤ d) : a + c ≤ b + d := by',
        goal_before: 'Chưa mở khối chứng minh',
        goal_after: 'a b c d : ℝ\nh1 : a ≤ b\nh2 : c ≤ d\n⊢ a + c ≤ b + d',
        hover_items: [
          {
            token: '≤',
            kind: 'symbol',
            type_signature: 'LE.le : ℝ → ℝ → Prop',
            docstring: 'Order relation on real numbers.',
            vi_note: 'Cộng từng vế hai bất đẳng thức cùng chiều.',
          },
        ],
        vi_summary: 'Mở bài toán cộng từng vế hai bất đẳng thức a ≤ b và c ≤ d.',
        vi_detail: 'Ta muốn nối một cầu trung gian: `a + c ≤ b + c ≤ b + d`. Khối `calc` trong Lean 4 cho phép viết chuỗi bắc cầu tự nhiên hệt như trên bảng đen.',
        has_state_change: true,
      },
      {
        line_num: 4,
        code_text: '  calc',
        goal_before: 'a b c d : ℝ\nh1 : a ≤ b\nh2 : c ≤ d\n⊢ a + c ≤ b + d',
        goal_after: 'a b c d : ℝ\nh1 : a ≤ b\nh2 : c ≤ d\n⊢ a + c ≤ b + d',
        hover_items: [
          {
            token: 'calc',
            kind: 'tactic',
            type_signature: 'calc block : transitive chain of relations',
            docstring: 'Starts a calculational proof chain.',
            vi_note: 'Bắt đầu khối biến đổi liên tiếp bằng tính chất bắc cầu.',
          },
        ],
        vi_summary: 'Mở khối calc để viết chuỗi bất đẳng thức bắc cầu từng bước.',
        vi_detail: 'Mỗi dòng trong `calc` phải kèm theo chứng minh sau dấu `:=`; ký tự `_` ở dòng sau đại diện cho vế phải của dòng ngay trước đó.',
        has_state_change: false,
      },
      {
        line_num: 5,
        code_text: '    a + c ≤ b + c := add_le_add_right h1 c',
        goal_before: 'a b c d : ℝ\nh1 : a ≤ b\nh2 : c ≤ d\n⊢ a + c ≤ b + d',
        goal_after: 'a b c d : ℝ\nh1 : a ≤ b\nh2 : c ≤ d\n⊢ b + c ≤ b + d',
        hover_items: [
          {
            token: 'add_le_add_right',
            kind: 'theorem',
            type_signature: 'add_le_add_right : a ≤ b → ∀ c, a + c ≤ b + c',
            docstring: 'Adding the same constant on the right preserves inequality.',
            vi_note: 'Cộng cùng số thực c vào bên phải hai vế của h1 : a ≤ b.',
          },
        ],
        vi_summary: 'Bước trung gian 1: cộng c vào hai vế của h1 được a + c ≤ b + c; chỉ còn cần b + c ≤ b + d.',
        vi_detail: 'Sau khi chứng minh được mắt xích đầu `a + c ≤ b + c`, phần việc còn lại của chuỗi bắc cầu rút gọn thành mục tiêu `b + c ≤ b + d`.',
        has_state_change: true,
      },
      {
        line_num: 6,
        code_text: '    _ ≤ b + d := add_le_add_left h2 b',
        goal_before: 'a b c d : ℝ\nh1 : a ≤ b\nh2 : c ≤ d\n⊢ b + c ≤ b + d',
        goal_after: 'goals accomplished',
        hover_items: [
          {
            token: 'add_le_add_left',
            kind: 'theorem',
            type_signature: 'add_le_add_left : c ≤ d → ∀ b, b + c ≤ b + d',
            docstring: 'Adding the same constant on the left preserves inequality.',
            vi_note: 'Cộng cùng số thực b vào bên trái hai vế của h2 : c ≤ d.',
          },
        ],
        vi_summary: 'Bước trung gian 2: cộng b vào hai vế của h2 được b + c ≤ b + d, khép chuỗi calc!',
        vi_detail: 'Lean tự động áp dụng tính bắc cầu `le_trans` ghép hai bước `a + c ≤ b + c` và `b + c ≤ b + d` lại để hoàn tất định lý.',
        has_state_change: true,
      },
    ],
  },
  {
    title: 'Bài 10: Bất đẳng thức tổng bình phương 3 biến (ab + bc + ca ≤ a² + b² + c²)',
    topic: 'Bất đẳng thức',
    difficulty: 'Nâng cao',
    raw_code: `-- Bài 10: Bất đẳng thức đối xứng 3 biến trên ℝ
theorem sum_mul_le_sum_sq (a b c : ℝ) :
    a * b + b * c + c * a ≤ a ^ 2 + b ^ 2 + c ^ 2 := by
  have h1 : 0 ≤ (a - b) ^ 2 := sq_nonneg (a - b)
  have h2 : 0 ≤ (b - c) ^ 2 := sq_nonneg (b - c)
  have h3 : 0 ≤ (c - a) ^ 2 := sq_nonneg (c - a)
  have hsum : 0 ≤ (a - b) ^ 2 + (b - c) ^ 2 + (c - a) ^ 2 := by
    linarith
  have hid : (a - b) ^ 2 + (b - c) ^ 2 + (c - a) ^ 2 =
      2 * (a ^ 2 + b ^ 2 + c ^ 2 - (a * b + b * c + c * a)) := by
    ring
  linarith`,
    annotations: [
      {
        line_num: 3,
        code_text: '    a * b + b * c + c * a ≤ a ^ 2 + b ^ 2 + c ^ 2 := by',
        goal_before: 'Chưa mở khối chứng minh',
        goal_after: 'a b c : ℝ\n⊢ a * b + b * c + c * a ≤ a ^ 2 + b ^ 2 + c ^ 2',
        hover_items: [
          {
            token: 'ℝ',
            kind: 'symbol',
            type_signature: 'Real : Type',
            docstring: 'The field of real numbers.',
            vi_note: 'Ba biến thực a, b, c.',
          },
        ],
        vi_summary: 'Khởi tạo bất đẳng thức đối xứng 3 biến ab + bc + ca ≤ a² + b² + c².',
        vi_detail: 'Chiến lược quen thuộc trong đề thi học sinh giỏi: nhân đôi hai vế và ghép thành tổng ba bình phương `(a - b)² + (b - c)² + (c - a)² ≥ 0`.',
        has_state_change: true,
      },
      {
        line_num: 4,
        code_text: '  have h1 : 0 ≤ (a - b) ^ 2 := sq_nonneg (a - b)',
        goal_before: 'a b c : ℝ\n⊢ a * b + b * c + c * a ≤ a ^ 2 + b ^ 2 + c ^ 2',
        goal_after: 'a b c : ℝ\nh1 : 0 ≤ (a - b) ^ 2\n⊢ a * b + b * c + c * a ≤ a ^ 2 + b ^ 2 + c ^ 2',
        hover_items: [
          {
            token: 'sq_nonneg',
            kind: 'theorem',
            type_signature: 'sq_nonneg (x : ℝ) : 0 ≤ x ^ 2',
            docstring: 'Squares are non-negative.',
            vi_note: 'Bổ sung giả thiết bình phương thứ nhất không âm.',
          },
        ],
        vi_summary: 'Ghi nhận giả thiết đầu tiên h1 : 0 ≤ (a - b)².',
        vi_detail: 'Thêm bất đẳng thức sơ cấp đầu tiên vào ngữ cảnh chứng minh.',
        has_state_change: true,
      },
      {
        line_num: 5,
        code_text: '  have h2 : 0 ≤ (b - c) ^ 2 := sq_nonneg (b - c)',
        goal_before: 'a b c : ℝ\nh1 : 0 ≤ (a - b) ^ 2\n⊢ a * b + b * c + c * a ≤ a ^ 2 + b ^ 2 + c ^ 2',
        goal_after: 'a b c : ℝ\nh1 : 0 ≤ (a - b) ^ 2\nh2 : 0 ≤ (b - c) ^ 2\n⊢ a * b + b * c + c * a ≤ a ^ 2 + b ^ 2 + c ^ 2',
        hover_items: [
          {
            token: 'sq_nonneg',
            kind: 'theorem',
            type_signature: 'sq_nonneg (x : ℝ) : 0 ≤ x ^ 2',
            docstring: 'Squares are non-negative.',
            vi_note: 'Bổ sung giả thiết bình phương thứ hai không âm.',
          },
        ],
        vi_summary: 'Ghi nhận giả thiết thứ hai h2 : 0 ≤ (b - c)².',
        vi_detail: 'Tạo cấu trúc đối xứng vòng quanh `(a, b, c)`.',
        has_state_change: true,
      },
      {
        line_num: 6,
        code_text: '  have h3 : 0 ≤ (c - a) ^ 2 := sq_nonneg (c - a)',
        goal_before: 'a b c : ℝ\nh1 : 0 ≤ (a - b) ^ 2\nh2 : 0 ≤ (b - c) ^ 2\n⊢ a * b + b * c + c * a ≤ a ^ 2 + b ^ 2 + c ^ 2',
        goal_after: 'a b c : ℝ\nh1 : 0 ≤ (a - b) ^ 2\nh2 : 0 ≤ (b - c) ^ 2\nh3 : 0 ≤ (c - a) ^ 2\n⊢ a * b + b * c + c * a ≤ a ^ 2 + b ^ 2 + c ^ 2',
        hover_items: [
          {
            token: 'sq_nonneg',
            kind: 'theorem',
            type_signature: 'sq_nonneg (x : ℝ) : 0 ≤ x ^ 2',
            docstring: 'Squares are non-negative.',
            vi_note: 'Bổ sung giả thiết bình phương thứ ba không âm.',
          },
        ],
        vi_summary: 'Ghi nhận giả thiết thứ ba h3 : 0 ≤ (c - a)².',
        vi_detail: 'Cả 3 bình phương không âm đã sẵn sàng trong ngữ cảnh.',
        has_state_change: true,
      },
      {
        line_num: 8,
        code_text: '    linarith',
        goal_before: 'a b c : ℝ\nh1 : 0 ≤ (a - b) ^ 2\nh2 : 0 ≤ (b - c) ^ 2\nh3 : 0 ≤ (c - a) ^ 2\n⊢ 0 ≤ (a - b) ^ 2 + (b - c) ^ 2 + (c - a) ^ 2',
        goal_after: 'a b c : ℝ\nh1 : 0 ≤ (a - b) ^ 2\nh2 : 0 ≤ (b - c) ^ 2\nh3 : 0 ≤ (c - a) ^ 2\nhsum : 0 ≤ (a - b) ^ 2 + (b - c) ^ 2 + (c - a) ^ 2\n⊢ a * b + b * c + c * a ≤ a ^ 2 + b ^ 2 + c ^ 2',
        hover_items: [
          {
            token: 'linarith',
            kind: 'tactic',
            type_signature: 'linarith',
            docstring: 'Combines h1, h2, h3 linearly.',
            vi_note: 'Cộng 3 bất đẳng thức h1, h2, h3 để sinh giả thiết hsum.',
          },
        ],
        vi_summary: 'Cộng ba bất đẳng thức không âm h1, h2, h3 lại thành giả thiết hsum.',
        vi_detail: 'Tactic `linarith` chứng minh tổng 3 số không âm là không âm và lưu kết quả vào `hsum`.',
        has_state_change: true,
      },
      {
        line_num: 11,
        code_text: '    ring',
        goal_before: 'a b c : ℝ\nhsum : 0 ≤ (a - b) ^ 2 + (b - c) ^ 2 + (c - a) ^ 2\n⊢ (a - b) ^ 2 + (b - c) ^ 2 + (c - a) ^ 2 = 2 * (a ^ 2 + b ^ 2 + c ^ 2 - (a * b + b * c + c * a))',
        goal_after: 'a b c : ℝ\nhsum : 0 ≤ (a - b) ^ 2 + (b - c) ^ 2 + (c - a) ^ 2\nhid : (a - b) ^ 2 + (b - c) ^ 2 + (c - a) ^ 2 = 2 * (a ^ 2 + b ^ 2 + c ^ 2 - (a * b + b * c + c * a))\n⊢ a * b + b * c + c * a ≤ a ^ 2 + b ^ 2 + c ^ 2',
        hover_items: [
          {
            token: 'ring',
            kind: 'tactic',
            type_signature: 'ring',
            docstring: 'Verifies algebraic factorization identity.',
            vi_note: 'Chứng minh hằng đẳng thức phân tích hid chỉ trong 1 bước.',
          },
        ],
        vi_summary: 'Xác minh hằng đẳng thức biến đổi hid giữa tổng bình phương và biểu thức gốc.',
        vi_detail: 'Đẳng thức `hid` kết nối trực tiếp tổng 3 bình phương ở `hsum` với hiệu `(a² + b² + c²) - (ab + bc + ca)`.',
        has_state_change: true,
      },
      {
        line_num: 12,
        code_text: '  linarith',
        goal_before: 'a b c : ℝ\nhsum : 0 ≤ (a - b) ^ 2 + (b - c) ^ 2 + (c - a) ^ 2\nhid : (a - b) ^ 2 + (b - c) ^ 2 + (c - a) ^ 2 = 2 * (a ^ 2 + b ^ 2 + c ^ 2 - (a * b + b * c + c * a))\n⊢ a * b + b * c + c * a ≤ a ^ 2 + b ^ 2 + c ^ 2',
        goal_after: 'goals accomplished',
        hover_items: [
          {
            token: 'linarith',
            kind: 'tactic',
            type_signature: 'linarith',
            docstring: 'Concludes target inequality from hsum and hid.',
            vi_note: 'Từ 0 ≤ 2(X - Y) suy ra ngay Y ≤ X và hoàn tất chứng minh.',
          },
        ],
        vi_summary: 'Kết hợp hsum và hid bằng linarith để rút ra ab + bc + ca ≤ a² + b² + c².',
        vi_detail: 'Tactic `linarith` tự động thế `hid` vào `hsum`, chia hai vế cho 2 và chuyển vế để kết thúc định lý một cách tuyệt đối chặt chẽ.',
        has_state_change: true,
      },
    ],
  },
];
