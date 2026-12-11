import type { GlossaryEntry, HoverSymbolInfo } from '../types/lean.ts';

export interface RichHoverDoc {
  token: string;
  qualifiedName: string;
  modulePath: string;
  badge: string; // e.g. "Mathlib · tactic", "Init · theorem", "Core · ký hiệu"
  codeBlock: string;
  paragraphs: string[]; // Supports inline `code` spans rendered as clean monospace chips
  exampleCode?: string;
  glossaryQuery?: string;
}

export const RICH_HOVER_CATALOG: Record<string, RichHoverDoc> = {
  // =========================================================================
  // KÝ HIỆU TOÁN HỌC & LOGIC (CORE / MATHLIB)
  // =========================================================================
  '⊢': {
    token: '⊢',
    qualifiedName: 'Lean.Infoview.Turnstile',
    modulePath: 'Lean.Elab.Tactic.Basic',
    badge: 'Lean 4 · mục tiêu',
    codeBlock: `ctx : Các giả thiết đã biết\n⊢ P   -- Mệnh đề đích cần chứng minh từ ctx`,
    paragraphs: [
      'Ký hiệu `⊢` (Turnstile) phân tách phần **ngữ cảnh giả thiết** ở phía trên với **mục tiêu cần chứng minh** (`Goal`) nằm ngay sau nó.',
      'Toàn bộ quá trình viết chứng minh trong Lean 4 là dùng các chiến thuật (`tactic`) để biến đổi dần mục tiêu sau `⊢` cho tới khi tất cả các nhánh đều đóng (`goals accomplished`).',
    ],
    exampleCode: `n : ℕ\n⊢ 0 + n = n`,
  },
  '∀': {
    token: '∀',
    qualifiedName: 'Init.Prelude.Forall',
    modulePath: 'Init.Prelude · lượng từ phổ quát',
    badge: 'Core · ký hiệu',
    codeBlock: `notation "∀ " x " : " α ", " P x => (x : α) → P x\n  /-- Mệnh đề đúng với mọi phần tử x thuộc kiểu α (kiểu hàm phụ thuộc Π). -/`,
    paragraphs: [
      'Lượng từ với mọi `∀ x : α, P x` khẳng định tính chất `P x` đúng cho **mọi** phần tử `x` thuộc kiểu dữ liệu hoặc tập hợp `α`. Trong lý thuyết kiểu của Lean 4, `∀` thực chất là một kiểu hàm phụ thuộc (`Pi-type`).',
      'Khi `∀ x` xuất hiện ở **mục tiêu** (`⊢ ∀ x, P x`), hãy dùng `intro x` để lấy một phần tử `x` bất kỳ vào giả thiết. Khi `h : ∀ x, P x` nằm ở **giả thiết**, bạn có thể áp dụng trực tiếp `h a` cho một giá trị `a` cụ thể.',
    ],
    exampleCode: `theorem ex : ∀ n : ℕ, n + 0 = n := by\n  intro n\n  rfl`,
  },
  '∃': {
    token: '∃',
    qualifiedName: 'Init.Core.Exists',
    modulePath: 'Init.Core:182',
    badge: 'Init · inductive',
    codeBlock: `inductive Exists {α : Sort u} (p : α → Prop) : Prop where\n  /-- Chứng minh tồn tại gồm một nhân chứng w và chứng minh p w. -/\n  | intro (w : α) (h : p w) : Exists p`,
    paragraphs: [
      'Lượng từ tồn tại `∃ x : α, P x` khẳng định có **ít nhất một** phần tử `x` thuộc `α` thỏa mãn điều kiện `P x`.',
      'Khi `∃` nằm ở **mục tiêu**, dùng chiến thuật `use w` (hoặc `exact ⟨w, hw⟩`) để chỉ ra phần tử nhân chứng `w` cụ thể. Khi `h : ∃ x, P x` nằm ở **giả thiết**, dùng `rcases h with ⟨x, hx⟩` để tách lấy `x` và tính chất `hx : P x`.',
    ],
    exampleCode: `rcases hm with ⟨k, hk⟩\nuse k + j`,
  },
  '→': {
    token: '→',
    qualifiedName: 'Init.Prelude.Function',
    modulePath: 'Init.Prelude · phép kéo theo',
    badge: 'Core · ký hiệu',
    codeBlock: `P → Q   -- Nếu P đúng thì Q đúng\nα → β   -- Kiểu hàm nhận đầu vào α và trả về β`,
    paragraphs: [
      'Phép kéo theo `P → Q` biểu thị "nếu `P` thì `Q`". Theo tương ứng Curry–Howard trong Lean 4, chứng minh của `P → Q` chính là một hàm biến chứng minh của `P` thành chứng minh của `Q`.',
      'Khi mục tiêu có dạng `⊢ P → Q`, dùng `intro hP` để giả sử `hP : P` và đổi mục tiêu còn `⊢ Q`. Khi đã có `hPQ : P → Q` và `hP : P`, biểu thức `hPQ hP` cho ra ngay chứng minh của `Q` (quy tắc Modus Ponens).',
    ],
    exampleCode: `intro hP\nexact hPQ hP`,
  },
  '↔': {
    token: '↔',
    qualifiedName: 'Init.Core.Iff',
    modulePath: 'Init.Core:118',
    badge: 'Init · structure',
    codeBlock: `structure Iff (a b : Prop) : Prop where\n  /-- Chiều thuận (modus ponens): a → b -/\n  mp : a → b\n  /-- Chiều đảo (modus ponens reverse): b → a -/\n  mpr : b → a`,
    paragraphs: [
      'Phép tương đương logic `P ↔ Q` ("`P` khi và chỉ khi `Q`") gồm hai chiều kéo theo: chiều thuận `mp : P → Q` và chiều đảo `mpr : Q → P`.',
      'Để chứng minh mục tiêu `⊢ P ↔ Q`, dùng `constructor` để tách thành hai nhánh con `case mp` và `case mpr`. Bạn cũng có thể dùng `rw [h]` với một giả thiết `h : P ↔ Q` để thay thế `P` bằng `Q` ngay trong mục tiêu.',
    ],
    exampleCode: `theorem de_morgan (P Q : Prop) : ¬(P ∨ Q) ↔ ¬P ∧ ¬Q := by\n  constructor`,
  },
  '∧': {
    token: '∧',
    qualifiedName: 'Init.Core.And',
    modulePath: 'Init.Core:86',
    badge: 'Init · structure',
    codeBlock: `structure And (a b : Prop) : Prop where\n  /-- Chứng minh vế trái và vế phải đồng thời đúng. -/\n  intro :: (left : a) (right : b)`,
    paragraphs: [
      'Phép hội `P ∧ Q` ("`P` và `Q`") đúng khi và chỉ khi **cả hai** mệnh đề `P` và `Q` đều đúng.',
      'Ở **mục tiêu**, dùng `constructor` (hoặc `exact ⟨hP, hQ⟩`) để chứng minh từng vế. Ở **giả thiết** `h : P ∧ Q`, dùng `rcases h with ⟨hP, hQ⟩` hoặc truy cập trực tiếp `h.1` (`h.left`) và `h.2` (`h.right`).',
    ],
    exampleCode: `rcases hx with ⟨hxA, hxB⟩\nexact ⟨hxB, hxA⟩`,
  },
  '∨': {
    token: '∨',
    qualifiedName: 'Init.Core.Or',
    modulePath: 'Init.Core:101',
    badge: 'Init · inductive',
    codeBlock: `inductive Or (a b : Prop) : Prop where\n  | inl (h : a) : Or a b\n  | inr (h : b) : Or a b`,
    paragraphs: [
      'Phép tuyển `P ∨ Q` ("`P` hoặc `Q`") đúng khi **ít nhất một** trong hai mệnh đề `P` hoặc `Q` đúng.',
      'Để chứng minh `⊢ P ∨ Q`, dùng `left` (chọn chứng minh `P`) hoặc `right` (chọn chứng minh `Q`). Khi có giả thiết `h : P ∨ Q`, dùng `cases h with | inl hP => ... | inr hQ => ...` để xét đủ cả hai trường hợp.',
    ],
    exampleCode: `cases h with\n| inl hP => left; exact hP\n| inr hQ => right; exact hQ`,
  },
  '¬': {
    token: '¬',
    qualifiedName: 'Init.Core.Not',
    modulePath: 'Init.Core:134',
    badge: 'Init · def',
    codeBlock: `def Not (a : Prop) : Prop :=\n  /-- Phủ định ¬a được định nghĩa là: nếu a đúng thì dẫn tới mâu thuẫn False. -/\n  a → False`,
    paragraphs: [
      'Phép phủ định `¬P` trong Lean 4 được định nghĩa chính xác là `P → False`. Nhờ định nghĩa này, mọi kỹ thuật của phép kéo theo đều dùng được cho phủ định.',
      'Để chứng minh `⊢ ¬P`, chỉ cần viết `intro hP` (giả sử `P` đúng) rồi dẫn ra mâu thuẫn `False`. Nếu đồng thời có `hnP : ¬P` và `hP : P`, biểu thức `hnP hP` tạo ra ngay `False`.',
    ],
    exampleCode: `intro hP\nexact h (Or.inl hP)`,
  },
  'ℕ': {
    token: 'ℕ',
    qualifiedName: 'Init.Prelude.Nat',
    modulePath: 'Init.Prelude:412',
    badge: 'Init · inductive',
    codeBlock: `inductive Nat : Type where\n  /-- Số 0 (trường hợp cơ sở Peano). -/\n  | zero : Nat\n  /-- Phép lấy số kế tiếp n + 1. -/\n  | succ (n : Nat) : Nat`,
    paragraphs: [
      'Tập số tự nhiên `ℕ = {0, 1, 2, 3, ...}` được xây dựng quy nạp theo hệ tiên đề Peano từ `Nat.zero` (`0`) và hàm kế tiếp `Nat.succ` (`n + 1`).',
      'Lưu ý quan trọng: phép trừ trên `ℕ` là phép trừ cắt cụt (`3 - 5 = 0`). Khi làm bài toán có số âm hoặc chuyển vế trừ tự do, nên dùng tập số nguyên `ℤ` hoặc số thực `ℝ`.',
    ],
    exampleCode: `induction n with\n| zero => rfl\n| succ k ih => ...`,
  },
  'ℤ': {
    token: 'ℤ',
    qualifiedName: 'Init.Data.Int.Basic.Int',
    modulePath: 'Init.Data.Int.Basic:24',
    badge: 'Init · inductive',
    codeBlock: `inductive Int : Type where\n  | ofNat (n : Nat) : Int\n  | negSucc (n : Nat) : Int  -- biểu diễn -(n + 1)`,
    paragraphs: [
      'Tập số nguyên `ℤ = {..., -2, -1, 0, 1, 2, ...}` có đầy đủ cấu trúc **vành giao hoán có đơn vị** (`CommRing ℤ`), nên phép trừ luôn đóng và các tactic đại số như `ring`, `omega`, `linarith` hoạt động rất mạnh.',
      'Thường dùng cho các bài toán chia hết, tính chẵn lẻ (`∃ k : ℤ, n = 2 * k`), đồng dư và hằng đẳng thức nguyên.',
    ],
    exampleCode: `theorem even_add (m n : ℤ) : ...`,
  },
  'ℝ': {
    token: 'ℝ',
    qualifiedName: 'Mathlib.Data.Real.Basic.Real',
    modulePath: 'Mathlib.Data.Real.Basic:78',
    badge: 'Mathlib · structure',
    codeBlock: `structure Real : Type where\n  /-- Xây dựng tập số thực từ lớp tương đương các dãy Cauchy số hữu tỷ. -/\n  cauchy : CauSeq.Completion.Cauchy (abs : ℚ → ℚ)`,
    paragraphs: [
      'Trường số thực đầy đủ `ℝ` trong Mathlib (thỏa mãn `[LinearOrderedField ℝ]`), hỗ trợ đầy đủ thứ tự toàn phần, phép chia, lũy thừa và các bổ đề bất đẳng thức.',
      'Khi chứng minh bất đẳng thức trên `ℝ`, bộ đôi chiến thuật `ring` (khai triển hằng đẳng thức), `sq_nonneg` (`0 ≤ x ^ 2`) và `linarith` (tổ hợp tuyến tính bất đẳng thức) giải quyết được hầu hết bài toán THPT và đại cương.',
    ],
    exampleCode: `have hsq : 0 ≤ (a - b) ^ 2 := sq_nonneg (a - b)\nlinarith`,
  },
  '≤': {
    token: '≤',
    qualifiedName: 'Init.Prelude.LE.le',
    modulePath: 'Init.Prelude · class LE',
    badge: 'Init · class',
    codeBlock: `class LE (α : Type u) where\n  /-- Quan hệ thứ tự nhỏ hơn hoặc bằng a ≤ b. -/\n  le : α → α → Prop`,
    paragraphs: [
      'Ký hiệu `a ≤ b` biểu thị quan hệ thứ tự nhỏ hơn hoặc bằng trên các kiểu có cài đặt lớp `LE` (như `ℕ`, `ℤ`, `ℝ`).',
      'Trong chứng minh bất đẳng thức, bạn có thể nối chuỗi bằng `calc`, cộng hai vế bằng `add_le_add_right` / `add_le_add_left`, hoặc gọi trực tiếp `linarith` / `omega`.',
    ],
    exampleCode: `calc a + c ≤ b + c := add_le_add_right h1 c\n  _ ≤ b + d := add_le_add_left h2 b`,
  },
  '∈': {
    token: '∈',
    qualifiedName: 'Init.Prelude.Membership.mem',
    modulePath: 'Init.Prelude · class Membership',
    badge: 'Init · class',
    codeBlock: `class Membership (α : outParam (Type u)) (γ : Type v) where\n  /-- Phần tử a thuộc cấu trúc / tập hợp s. -/\n  mem : γ → α → Prop`,
    paragraphs: [
      'Ký hiệu `x ∈ A` biểu thị phần tử `x` thuộc tập hợp `A`. Trong Mathlib, một tập hợp `A : Set α` chính là một vị từ `α → Prop`, nên `x ∈ A` tương đương theo định nghĩa với `A x`.',
      'Khi gặp `x ∈ A ∩ B`, `x ∈ A ∪ B` hay `x ∈ A ∖ B`, Lean tự hiểu chúng lần lượt tương đương với `x ∈ A ∧ x ∈ B`, `x ∈ A ∨ x ∈ B` và `x ∈ A ∧ x ∉ B`.',
    ],
    exampleCode: `intro x hx\nrcases hx with ⟨hxA, hxB⟩`,
  },
  '⊆': {
    token: '⊆',
    qualifiedName: 'Mathlib.Data.Set.Defs.Subset',
    modulePath: 'Mathlib.Data.Set.Defs:58',
    badge: 'Mathlib · def',
    codeBlock: `protected def Set.Subset (s₁ s₂ : Set α) : Prop :=\n  /-- Mọi phần tử thuộc s₁ đều thuộc s₂. -/\n  ∀ ⦃a⦄, a ∈ s₁ → a ∈ s₂`,
    paragraphs: [
      'Quan hệ tập con `A ⊆ B` được định nghĩa hoàn toàn bằng logic lượng từ: `∀ x, x ∈ A → x ∈ B`.',
      'Vì vậy, bước đầu tiên chuẩn mực khi mục tiêu là `⊢ A ⊆ B` luôn là viết `intro x hx` để lấy một phần tử `x` bất kỳ cùng giả thiết `hx : x ∈ A`, sau đó chứng minh `⊢ x ∈ B`.',
    ],
    exampleCode: `theorem inter_swap : A ∩ B ⊆ B ∩ A := by\n  intro x hx`,
  },
  '∩': {
    token: '∩',
    qualifiedName: 'Mathlib.Data.Set.Defs.Inter',
    modulePath: 'Mathlib.Data.Set.Defs:114',
    badge: 'Mathlib · def',
    codeBlock: `instance : Inter (Set α) :=\n  ⟨fun s₁ s₂ => { a | a ∈ s₁ ∧ a ∈ s₂ }⟩`,
    paragraphs: [
      'Giao hai tập hợp `A ∩ B` gồm các phần tử thuộc **đồng thời** cả `A` và `B`: `x ∈ A ∩ B ↔ x ∈ A ∧ x ∈ B`.',
      'Nhờ định nghĩa trực tiếp qua phép hội `∧`, bạn có thể dùng `rcases hx with ⟨hxA, hxB⟩` để tách giả thiết `hx : x ∈ A ∩ B`, và dùng `constructor` (hoặc `⟨..., ...⟩`) khi chứng minh mục tiêu `⊢ x ∈ A ∩ B`.',
    ],
    exampleCode: `rcases hx with ⟨hxA, hxB⟩\nexact ⟨hxB, hxA⟩`,
  },
  '∪': {
    token: '∪',
    qualifiedName: 'Mathlib.Data.Set.Defs.Union',
    modulePath: 'Mathlib.Data.Set.Defs:106',
    badge: 'Mathlib · def',
    codeBlock: `instance : Union (Set α) :=\n  ⟨fun s₁ s₂ => { a | a ∈ s₁ ∨ a ∈ s₂ }⟩`,
    paragraphs: [
      'Hợp hai tập hợp `A ∪ B` gồm các phần tử thuộc **ít nhất một** trong hai tập `A` hoặc `B`: `x ∈ A ∪ B ↔ x ∈ A ∨ x ∈ B`.',
      'Khi `hx : x ∈ A ∪ B` là giả thiết, dùng `cases hx` để xét 2 trường hợp `x ∈ A` và `x ∈ B`. Khi `⊢ x ∈ A ∪ B` là mục tiêu, dùng `left` hoặc `right` để chọn chứng minh một trong hai tập.',
    ],
    exampleCode: `cases hxBC with\n| inl hxB => left; exact ⟨hxA, hxB⟩\n| inr hxC => right; exact ⟨hxA, hxC⟩`,
  },
  '∖': {
    token: '∖',
    qualifiedName: 'Mathlib.Data.Set.Defs.SDiff',
    modulePath: 'Mathlib.Data.Set.Defs:130',
    badge: 'Mathlib · def',
    codeBlock: `instance : SDiff (Set α) :=\n  ⟨fun s₁ s₂ => { a | a ∈ s₁ ∧ a ∉ s₂ }⟩`,
    paragraphs: [
      'Hiệu hai tập hợp `A ∖ B` gồm tất cả các phần tử thuộc `A` nhưng **không thuộc** `B`: `x ∈ A ∖ B ↔ x ∈ A ∧ x ∉ B`.',
      'Khi phân tích `hx : x ∈ A ∖ B`, lệnh `rcases hx with ⟨hxA, hnxB⟩` tách ngay ra `hxA : x ∈ A` và `hnxB : x ∉ B` (tức `x ∈ B → False`).',
    ],
    exampleCode: `rcases hx with ⟨hxA, hnxB⟩`,
  },
  ':=': {
    token: ':=',
    qualifiedName: 'Lean.Parser.Term.assign',
    modulePath: 'Lean.Parser.Command · cú pháp định nghĩa',
    badge: 'Core · cú pháp',
    codeBlock: `theorem <tên> (<tham số>) : <mệnh đề> := by\n  <các bước chứng minh>`,
    paragraphs: [
      'Toán tử `:=` ngăn cách phần **khai báo chữ ký kiểu / phát biểu mệnh đề** ở bên trái với phần **thân định nghĩa hoặc thân chứng minh** ở bên phải.',
      'Khi kết hợp thành `:= by`, Lean 4 chuyển từ chế độ biểu thức (`term mode`) sang chế độ chiến thuật tương tác từng bước (`tactic mode`).',
    ],
  },
  '⟨': {
    token: '⟨...⟩',
    qualifiedName: 'Lean.Parser.Term.anonymousCtor',
    modulePath: 'Lean.Parser.Term · cấu trúc ẩn danh',
    badge: 'Core · cú pháp',
    codeBlock: `⟨e₁, e₂⟩   -- Đóng gói nhanh cho cấu trúc có 1 hàm tạo (And, Exists, Iff, Prod)`,
    paragraphs: [
      'Cặp ngoặc nhọn `⟨e₁, e₂⟩` (Anonymous Constructor) giúp tạo nhanh một chứng minh cho kiểu cấu trúc như phép hội `P ∧ Q`, lượng từ tồn tại `∃ x, P x` hoặc tương đương `P ↔ Q` mà không cần viết tên hàm tạo `And.intro` hay `Exists.intro`.',
      'Khi dùng bên trong `rcases h with ⟨a, b⟩`, cặp ngoặc này có tác dụng ngược lại là **tách giải nén** các thành phần bên trong giả thiết `h`.',
    ],
    exampleCode: `rcases hx with ⟨hxA, hxB⟩\nexact ⟨hxB, hxA⟩`,
  },
  '⟩': {
    token: '⟨...⟩',
    qualifiedName: 'Lean.Parser.Term.anonymousCtor',
    modulePath: 'Lean.Parser.Term · cấu trúc ẩn danh',
    badge: 'Core · cú pháp',
    codeBlock: `⟨e₁, e₂⟩   -- Đóng gói / giải nén cấu trúc And, Exists, Iff`,
    paragraphs: [
      'Ngoặc đóng của bộ ngoặc cấu trúc `⟨...⟩`. Dùng để đóng gói chứng minh (`exact ⟨hxB, hxA⟩`) hoặc tách giả thiết (`rcases hx with ⟨hxA, hxB⟩`).',
    ],
    glossaryQuery: '⟨',
  },
  '·': {
    token: '·',
    qualifiedName: 'Lean.Parser.Tactic.cdot',
    modulePath: 'Lean.Parser.Tactic · dấu chấm nhánh',
    badge: 'Lean 4 · cú pháp',
    codeBlock: `constructor\n· <chứng minh mục tiêu con thứ nhất>\n· <chứng minh mục tiêu con thứ hai>`,
    paragraphs: [
      'Dấu chấm giữa `·` (Focus Bullet) dùng để **cô lập** mục tiêu con đầu tiên trong danh sách mục tiêu hiện tại. Nhờ đó bảng trạng thái chỉ hiển thị đúng nhánh đang giải và Lean sẽ báo lỗi ngay nếu bạn chưa đóng xong nhánh đó.',
      'Thường dùng ngay sau `constructor`, `cases` hoặc `induction` để cấu trúc chứng minh sạch đẹp, dễ đọc.',
    ],
  },

  // =========================================================================
  // CHIẾN THUẬT (TACTICS)
  // =========================================================================
  by: {
    token: 'by',
    qualifiedName: 'Lean.Parser.Term.byTactic',
    modulePath: 'Lean.Elab.Tactic.Basic',
    badge: 'Lean 4 · tactic',
    codeBlock: `by\n  tactic₁\n  tactic₂`,
    paragraphs: [
      'Từ khóa `by` mở **chế độ chứng minh chiến thuật** (`tactic mode`). Ngay tại thời điểm sau `by`, toàn bộ tham số của định lý được đưa lên ngữ cảnh giả thiết và kết luận trở thành mục tiêu đầu tiên sau dấu `⊢`.',
      'Mỗi dòng lệnh thụt lề bên dưới `by` sẽ biến đổi dần trạng thái chứng minh cho tới khi hoàn tất.',
    ],
  },
  intro: {
    token: 'intro',
    qualifiedName: 'Lean.Parser.Tactic.intro',
    modulePath: 'Lean.Elab.Tactic.Basic:142',
    badge: 'Lean 4 · tactic',
    codeBlock: `tactic intro [x₁ x₂ ...]\n  /-- Đưa biến của lượng từ ∀ hoặc giả thiết vế trái của → lên ngữ cảnh. -/\n  (⊢ ∀ x, P x)  ⇝  (x : α ⊢ P x)\n  (⊢ P → Q)     ⇝  (hP : P ⊢ Q)`,
    paragraphs: [
      'Chiến thuật `intro` lấy biến ở lượng từ `∀` hoặc vế trái của phép kéo theo `→` (cũng như định nghĩa `⊆` và `¬`) từ mục tiêu và đưa lên danh sách giả thiết.',
      'Bạn có thể đưa nhiều biến/giả thiết cùng lúc trên một dòng, ví dụ `intro x hx` khi chứng minh tập con `A ⊆ B` (tương đương câu *"Lấy phần tử x bất kỳ thuộc A..."* trong bài toán tự luận).',
    ],
    exampleCode: `intro x hx`,
  },
  rintro: {
    token: 'rintro',
    qualifiedName: 'Mathlib.Tactic.RCases.rintro',
    modulePath: 'Mathlib.Tactic.RCases:215',
    badge: 'Mathlib · tactic',
    codeBlock: `tactic rintro pat₁ pat₂ ...\n  /-- Kết hợp intro và rcases trong một bước duy nhất. -/\n  rintro ⟨hP, hQ⟩ (h1 | h2)`,
    paragraphs: [
      'Chiến thuật `rintro` là phiên bản mạnh của `intro`: vừa đưa giả thiết từ mục tiêu lên ngữ cảnh, vừa **tách ngay cấu trúc** bên trong theo mẫu `⟨a, b⟩` (cho `∧`, `∃`) hoặc `(h1 | h2)` (cho `∨`).',
      'Giúp rút gọn 3–4 dòng `intro` + `rcases` + `cases` lồng nhau thành một dòng duy nhất cực kỳ gọn gàng.',
    ],
    exampleCode: `rintro ⟨hnP, hnQ⟩ (hP | hQ)`,
    glossaryQuery: 'rcases',
  },
  rw: {
    token: 'rw',
    qualifiedName: 'Lean.Parser.Tactic.rewriteSeq',
    modulePath: 'Lean.Elab.Tactic.Rewrite:64',
    badge: 'Lean 4 · tactic',
    codeBlock: `tactic rw [thm₁, ← thm₂, ...] [at h]\n  /-- Thay thế vế trái bằng vế phải của đẳng thức (hoặc ↔). -/\n  -- Dùng mũi tên ← để thay theo chiều ngược lại (phải → trái).`,
    paragraphs: [
      'Chiến thuật `rw` (rewrite) tìm biểu thức khớp với vế trái của một định lý hoặc giả thiết đẳng thức `h : a = b` (hoặc tương đương `P ↔ Q`) và thay thế nó bằng vế phải.',
      'Thêm `←` phía trước tên định lý (`rw [← h]`) để thay ngược từ vế phải sang vế trái; thêm `at hsq` để thay ngay bên trong giả thiết `hsq` thay vì mục tiêu. Nếu sau khi thay hai vế bằng nhau hệt, `rw` tự động gọi `rfl` để đóng mục tiêu.',
    ],
    exampleCode: `rw [Nat.add_succ]\nrw [hexp] at hsq`,
  },
  simp: {
    token: 'simp',
    qualifiedName: 'Lean.Parser.Tactic.simp',
    modulePath: 'Lean.Elab.Tactic.Simp.Main:92',
    badge: 'Lean 4 · tactic',
    codeBlock: `tactic simp [extra_thm₁, extra_thm₂] [at h | *]\n  /-- Bộ rút gọn tự động sử dụng kho định lý đánh dấu @[simp]. -/`,
    paragraphs: [
      'Chiến thuật `simp` (Simplifier) tự động áp dụng liên tiếp hàng trăm định lý rút gọn chuẩn trong thư viện Lean 4 và Mathlib (như `a + 0 = a`, `P ∧ True ↔ P`, `x ∈ A ∩ B ↔ x ∈ A ∧ x ∈ B`) cho đến khi biểu thức gọn nhất.',
      'Bạn có thể truyền thêm định lý riêng vào ngoặc vuông `simp [h1, h2]` hoặc áp dụng lên mọi giả thiết bằng `simp at *`.',
    ],
    exampleCode: `simp [Nat.add_zero]`,
  },
  exact: {
    token: 'exact',
    qualifiedName: 'Lean.Parser.Tactic.exact',
    modulePath: 'Lean.Elab.Tactic.Basic:78',
    badge: 'Lean 4 · tactic',
    codeBlock: `tactic exact (e : TargetType)\n  /-- Đóng mục tiêu hiện tại bằng biểu thức e có kiểu khớp hoàn toàn. -/`,
    paragraphs: [
      'Chiến thuật `exact e` hoàn tất ngay lập tức mục tiêu hiện tại bằng cách cung cấp một giả thiết hoặc biểu thức chứng minh `e` có kiểu **trùng khớp hoàn toàn** với mệnh đề sau `⊢`.',
      'Ví dụ: khi mục tiêu là `⊢ R` và ta có `hQR : Q → R` cùng `hQ : Q`, lệnh `exact hQR hQ` đóng gọn bài toán.',
    ],
    exampleCode: `exact hQR hQ`,
  },
  apply: {
    token: 'apply',
    qualifiedName: 'Lean.Parser.Tactic.apply',
    modulePath: 'Lean.Elab.Tactic.Basic:105',
    badge: 'Lean 4 · tactic',
    codeBlock: `tactic apply (thm : H₁ → H₂ → ... → Goal)\n  /-- Suy luận ngược: khớp kết luận với mục tiêu, sinh các mục tiêu con H₁, H₂... -/`,
    paragraphs: [
      'Chiến thuật `apply` thực hiện **suy luận ngược** (backward reasoning): so khớp kết luận của một định lý `H → Goal` với mục tiêu hiện tại, sau đó đổi mục tiêu thành việc chứng minh các tiền đề `H`.',
      'Tương ứng với cách viết trong toán tự luận: *"Để chứng minh `Goal`, theo định lý `thm`, ta chỉ cần chứng minh `H`."*',
    ],
    exampleCode: `apply add_le_add_right`,
  },
  rfl: {
    token: 'rfl',
    qualifiedName: 'Init.Prelude.Eq.refl',
    modulePath: 'Init.Prelude:296',
    badge: 'Init · tactic',
    codeBlock: `theorem Eq.refl {α : Sort u} (a : α) : a = a\ntactic rfl  -- Đóng mục tiêu a = b khi a và b bằng nhau theo định nghĩa`,
    paragraphs: [
      'Chiến thuật `rfl` (reflexivity — tính phản xạ) đóng ngay các mục tiêu dạng `a = b` (hoặc `a ↔ a`, `a ≤ a`) khi hai vế **đồng nhất sau khi bung định nghĩa**.',
      'Ví dụ: `0 + 0 = 0` hay `2 + 3 = 5` đều được `rfl` đóng ngay lập tức vì vế trái tự rút gọn theo định nghĩa phép cộng thành vế phải.',
    ],
    exampleCode: `| zero =>\n  rfl`,
  },
  induction: {
    token: 'induction',
    qualifiedName: 'Lean.Parser.Tactic.induction',
    modulePath: 'Lean.Elab.Tactic.Induction:184',
    badge: 'Lean 4 · tactic',
    codeBlock: `tactic induction n with\n  | zero => <trường hợp cơ sở n = 0>\n  | succ k ih => <bước quy nạp với ih : P k>`,
    paragraphs: [
      'Chiến thuật `induction n with` áp dụng **nguyên lý quy nạp toán học** lên biến `n` (thuộc kiểu quy nạp như `ℕ` hoặc danh sách `List`).',
      'Trên `ℕ`, lệnh này tách mục tiêu thành 2 nhánh con: nhánh cơ sở `zero` (`n = 0`) và nhánh quy nạp `succ k ih` (`n = k + 1`), đồng thời tự động sinh ra **giả thiết quy nạp** `ih` khẳng định mệnh đề đã đúng với `k`.',
    ],
    exampleCode: `induction n with\n| zero => rfl\n| succ k ih => rw [Nat.add_succ, ih]`,
  },
  cases: {
    token: 'cases',
    qualifiedName: 'Lean.Parser.Tactic.cases',
    modulePath: 'Lean.Elab.Tactic.Induction:112',
    badge: 'Lean 4 · tactic',
    codeBlock: `tactic cases h with\n  | inl hP => <nhánh 1>\n  | inr hQ => <nhánh 2>`,
    paragraphs: [
      'Chiến thuật `cases h` thực hiện **xét từng trường hợp** (case analysis) dựa trên các hàm tạo có thể có của giả thiết `h` — phổ biến nhất là tách phép tuyển `h : P ∨ Q` thành hai nhánh `inl hP` và `inr hQ`.',
      'Khác với `induction`, `cases` chỉ phân nhánh theo cấu trúc mà **không** sinh giả thiết quy nạp `ih`.',
    ],
    exampleCode: `cases hxBC with\n| inl hxB => ...\n| inr hxC => ...`,
  },
  constructor: {
    token: 'constructor',
    qualifiedName: 'Lean.Parser.Tactic.constructor',
    modulePath: 'Lean.Elab.Tactic.Basic:218',
    badge: 'Lean 4 · tactic',
    codeBlock: `tactic constructor\n  (⊢ P ∧ Q)  ⇝  [⊢ P, ⊢ Q]\n  (⊢ P ↔ Q)  ⇝  [⊢ P → Q, ⊢ Q → P]`,
    paragraphs: [
      'Chiến thuật `constructor` áp dụng hàm tạo đầu tiên khớp với cấu trúc của mục tiêu hiện tại để **tách một mục tiêu ghép thành các mục tiêu con độc lập**.',
      'Rất hay dùng cho mục tiêu hội `P ∧ Q`, tập giao `x ∈ A ∩ B` (tách thành 2 mục tiêu `x ∈ A` và `x ∈ B`), hoặc tương đương hai chiều `P ↔ Q` (tách thành chiều thuận `mp` và chiều đảo `mpr`).',
    ],
    exampleCode: `constructor\n· exact hxB\n· exact hxA`,
  },
  rcases: {
    token: 'rcases',
    qualifiedName: 'Mathlib.Tactic.RCases.rcases',
    modulePath: 'Mathlib.Tactic.RCases:140',
    badge: 'Mathlib · tactic',
    codeBlock: `tactic rcases h with ⟨a, b⟩ | c\n  /-- Giải nén đệ quy giả thiết ∧, ∃, ↔ (bằng ⟨...⟩) và phân nhánh ∨ (bằng |). -/`,
    paragraphs: [
      'Chiến thuật `rcases` phân rã nhanh một giả thiết phức hợp thành các thành phần sơ cấp ngay trong một dòng theo mẫu.',
      'Dùng `rcases h with ⟨k, hk⟩` để lấy nhân chứng `k` từ `∃ k, ...`, hoặc `rcases hx with ⟨hxA, hxB⟩` để tách `x ∈ A ∩ B` thành `x ∈ A` và `x ∈ B`.',
    ],
    exampleCode: `rcases hm with ⟨k, hk⟩`,
  },
  have: {
    token: 'have',
    qualifiedName: 'Lean.Parser.Tactic.have',
    modulePath: 'Lean.Elab.Tactic.Basic:256',
    badge: 'Lean 4 · tactic',
    codeBlock: `tactic have h : PropStatement := proof\n  /-- Chứng minh một bổ đề trung gian rồi thêm h vào ngữ cảnh giả thiết. -/`,
    paragraphs: [
      'Chiến thuật `have` thực hiện **suy luận thuận** (forward reasoning): khẳng định một kết quả trung gian `h : Statement`, chứng minh nó (trực tiếp sau `:=` hoặc mở khối con `:= by`), rồi đưa `h` lên danh sách giả thiết.',
      'Tương ứng với câu *"Ta có..."* hoặc *"Nhận xét rằng..."* trong bài giải toán tự luận, giúp chia bài toán lớn thành các bước đệm dễ hiểu.',
    ],
    exampleCode: `have hsq : 0 ≤ (a - b) ^ 2 := sq_nonneg (a - b)`,
  },
  linarith: {
    token: 'linarith',
    qualifiedName: 'Mathlib.Tactic.Linarith',
    modulePath: 'Mathlib.Tactic.Linarith.Frontend:88',
    badge: 'Mathlib · tactic',
    codeBlock: `tactic linarith [extra_hyps]\n  /-- Bộ giải bất đẳng thức & đẳng thức tuyến tính (Fourier–Motzkin). -/`,
    paragraphs: [
      'Chiến thuật `linarith` (Linear Arithmetic) tự động tìm tổ hợp tuyến tính không âm của các giả thiết bất đẳng thức/đẳng thức trong ngữ cảnh để suy ra mục tiêu (hoặc phát hiện mâu thuẫn).',
      'Điểm mạnh: `linarith` xem các hạng tử bậc cao như `a ^ 2`, `a * b` như các ẩn độc lập — nên sau khi đã khai triển `(a - b) ^ 2 = a ^ 2 - 2*a*b + b ^ 2`, chỉ cần một lệnh `linarith` là chuyển vế xong ngay!',
    ],
    exampleCode: `rw [hexp] at hsq\nlinarith`,
  },
  ring: {
    token: 'ring',
    qualifiedName: 'Mathlib.Tactic.Ring',
    modulePath: 'Mathlib.Tactic.Ring.Basic:120',
    badge: 'Mathlib · tactic',
    codeBlock: `tactic ring\n  /-- Chuẩn hóa đa thức trên vành giao hoán (ℤ, ℚ, ℝ) để kiểm tra đẳng thức. -/`,
    paragraphs: [
      'Chiến thuật `ring` tự động khai triển, nhóm hạng tử và rút gọn mọi đẳng thức đa thức đúng trên **vành giao hoán** (như `ℤ`, `ℚ`, `ℝ`) chỉ dựa vào tiên đề cộng/nhân mà không dùng giả thiết phụ.',
      'Cực kỳ hữu ích cho các hằng đẳng thức như `(a - b) ^ 2 = a ^ 2 - 2 * a * b + b ^ 2` hay `(2 * k + 1) ^ 2 = 2 * (2 * k ^ 2 + 2 * k) + 1`.',
    ],
    exampleCode: `have hexp : (a - b) ^ 2 = a ^ 2 - 2 * a * b + b ^ 2 := by\n  ring`,
  },
  omega: {
    token: 'omega',
    qualifiedName: 'Lean.Elab.Tactic.Omega',
    modulePath: 'Lean.Elab.Tactic.Omega.Frontend:45',
    badge: 'Lean 4 · tactic',
    codeBlock: `tactic omega\n  /-- Thủ tục quyết định số học Presburger tuyến tính trên ℕ và ℤ. -/`,
    paragraphs: [
      'Chiến thuật `omega` tích hợp sẵn trong nhân Lean 4, tự động chứng minh các mệnh đề đẳng thức, bất đẳng thức và phép chia hết tuyến tính trên số tự nhiên `ℕ` và số nguyên `ℤ`.',
    ],
    exampleCode: `omega`,
  },
  use: {
    token: 'use',
    qualifiedName: 'Mathlib.Tactic.Use',
    modulePath: 'Mathlib.Tactic.Use:54',
    badge: 'Mathlib · tactic',
    codeBlock: `tactic use witness\n  (⊢ ∃ x, P x)  ⇝  (⊢ P witness)`,
    paragraphs: [
      'Chiến thuật `use w` cung cấp phần tử **nhân chứng** `w` để khử lượng từ tồn tại `∃ x` ở mục tiêu, biến mục tiêu `⊢ ∃ x, P x` thành việc kiểm tra tính chất cụ thể `⊢ P w`.',
      'Tương ứng với câu *"Chọn r = k + j, khi đó ta cần chứng minh..."* trong bài toán tự luận.',
    ],
    exampleCode: `use k + j\nrw [hk, hj]\nring`,
  },
  calc: {
    token: 'calc',
    qualifiedName: 'Lean.Parser.Tactic.calc',
    modulePath: 'Lean.Elab.Tactic.Calc:72',
    badge: 'Lean 4 · tactic',
    codeBlock: `calc\n  e₁ ≤ e₂ := proof₁\n  _  ≤ e₃ := proof₂`,
    paragraphs: [
      'Khối `calc` cho phép trình bày chứng minh dưới dạng **chuỗi biến đổi liên tiếp** (đẳng thức `=` hoặc bất đẳng thức `≤`, `<`) hệt như cách viết truyền thống trên giấy.',
      'Ký tự gạch dưới `_` ở đầu mỗi dòng kế tiếp tự động kế thừa vế phải của dòng ngay phía trên, và Lean tự áp dụng tính bắc cầu ghép toàn bộ chuỗi lại.',
    ],
    exampleCode: `calc a + c ≤ b + c := add_le_add_right h1 c\n  _ ≤ b + d := add_le_add_left h2 b`,
  },
  left: {
    token: 'left',
    qualifiedName: 'Lean.Parser.Tactic.left',
    modulePath: 'Lean.Elab.Tactic.Basic:230',
    badge: 'Lean 4 · tactic',
    codeBlock: `tactic left\n  (⊢ P ∨ Q)  ⇝  (⊢ P)   -- áp dụng Or.inl`,
    paragraphs: [
      'Khi mục tiêu có dạng phép tuyển `⊢ P ∨ Q` (hoặc `⊢ x ∈ A ∪ B`), lệnh `left` chọn chứng minh **nhánh bên trái** `P` để hoàn thành toàn bộ mệnh đề.',
    ],
    exampleCode: `left\nexact ⟨hxA, hxB⟩`,
  },
  right: {
    token: 'right',
    qualifiedName: 'Lean.Parser.Tactic.right',
    modulePath: 'Lean.Elab.Tactic.Basic:236',
    badge: 'Lean 4 · tactic',
    codeBlock: `tactic right\n  (⊢ P ∨ Q)  ⇝  (⊢ Q)   -- áp dụng Or.inr`,
    paragraphs: [
      'Khi mục tiêu có dạng phép tuyển `⊢ P ∨ Q` (hoặc `⊢ x ∈ A ∪ B`), lệnh `right` chọn chứng minh **nhánh bên phải** `Q` để hoàn thành toàn bộ mệnh đề.',
    ],
    exampleCode: `right\nexact ⟨hxA, hxC⟩`,
  },

  // =========================================================================
  // ĐỊNH LÝ & HÀM TIÊU CHUẨN (INIT / MATHLIB)
  // =========================================================================
  'Nat.add_zero': {
    token: 'Nat.add_zero',
    qualifiedName: 'Init.Data.Nat.Basic.Nat.add_zero',
    modulePath: 'Init.Data.Nat.Basic:112',
    badge: 'Init · theorem',
    codeBlock: `theorem Nat.add_zero (n : ℕ) :\n  n + 0 = n`,
    paragraphs: [
      'Phần tử trung hòa bên phải của phép cộng trên số tự nhiên: cộng `0` vào bên phải `n` giữ nguyên giá trị `n`.',
      'Thường dùng trong `rw [Nat.add_zero]` để rút gọn vế có dạng `a + 0` thành `a`.',
    ],
  },
  'Nat.zero_add': {
    token: 'Nat.zero_add',
    qualifiedName: 'Init.Data.Nat.Basic.Nat.zero_add',
    modulePath: 'Init.Data.Nat.Basic:118',
    badge: 'Init · theorem',
    codeBlock: `theorem Nat.zero_add (n : ℕ) :\n  0 + n = n`,
    paragraphs: [
      'Phần tử trung hòa bên trái của phép cộng trên số tự nhiên: `0 + n = n`. Khác với `Nat.add_zero`, đẳng thức này không phải định nghĩa trực tiếp mà phải chứng minh bằng quy nạp theo `n`.',
    ],
  },
  'Nat.add_succ': {
    token: 'Nat.add_succ',
    qualifiedName: 'Init.Data.Nat.Basic.Nat.add_succ',
    modulePath: 'Init.Data.Nat.Basic:124',
    badge: 'Init · theorem',
    codeBlock: `theorem Nat.add_succ (n m : ℕ) :\n  n + (m + 1) = (n + m) + 1`,
    paragraphs: [
      'Định nghĩa đệ quy của phép cộng trên số kế tiếp: đưa phép `+ 1` từ bên trong số hạng thứ hai ra ngoài dấu ngoặc.',
      'Trong chứng minh quy nạp theo `m`, lệnh `rw [Nat.add_succ]` làm lộ ra cụm `n + m` để ta áp dụng ngay giả thiết quy nạp `ih`.',
    ],
  },
  'Nat.succ_add': {
    token: 'Nat.succ_add',
    qualifiedName: 'Init.Data.Nat.Basic.Nat.succ_add',
    modulePath: 'Init.Data.Nat.Basic:130',
    badge: 'Init · theorem',
    codeBlock: `theorem Nat.succ_add (n m : ℕ) :\n  (n + 1) + m = (n + m) + 1`,
    paragraphs: [
      'Đưa phép `+ 1` từ số hạng bên trái ra ngoài tổng: `(n + 1) + m = (n + m) + 1`.',
      'Thường kết hợp với `Nat.add_succ` và `ih` ở bước cuối khi chứng minh tính giao hoán `a + b = b + a`.',
    ],
  },
  sq_nonneg: {
    token: 'sq_nonneg',
    qualifiedName: 'Mathlib.Algebra.Order.Ring.Defs.sq_nonneg',
    modulePath: 'Mathlib.Algebra.Order.Ring.Defs:248',
    badge: 'Mathlib · theorem',
    codeBlock: `theorem sq_nonneg {α : Type u} [LinearOrderedRing α] (a : α) :\n  0 ≤ a ^ 2`,
    paragraphs: [
      'Bình phương của mọi phần tử `a` trong một vành có thứ tự tuyến tính (như `ℤ`, `ℚ`, `ℝ`) luôn không âm: `0 ≤ a ^ 2`.',
      'Đây là viên gạch nền tảng cho hầu hết các bất đẳng thức cổ điển (AM-GM, Cauchy–Schwarz, tổng bình phương) bằng cách viết `have hsq : 0 ≤ (a - b) ^ 2 := sq_nonneg (a - b)`.',
    ],
  },
  add_le_add_right: {
    token: 'add_le_add_right',
    qualifiedName: 'Mathlib.Algebra.Order.Monoid.Defs.add_le_add_right',
    modulePath: 'Mathlib.Algebra.Order.Monoid.Defs:142',
    badge: 'Mathlib · theorem',
    codeBlock: `theorem add_le_add_right {a b : α} (h : a ≤ b) (c : α) :\n  a + c ≤ b + c`,
    paragraphs: [
      'Tính đơn điệu bên phải của phép cộng: nếu `a ≤ b` thì cộng cùng một số `c` vào bên phải cả hai vế vẫn giữ nguyên chiều bất đẳng thức (`a + c ≤ b + c`).',
    ],
  },
  add_le_add_left: {
    token: 'add_le_add_left',
    qualifiedName: 'Mathlib.Algebra.Order.Monoid.Defs.add_le_add_left',
    modulePath: 'Mathlib.Algebra.Order.Monoid.Defs:136',
    badge: 'Mathlib · theorem',
    codeBlock: `theorem add_le_add_left {a b : α} (h : a ≤ b) (c : α) :\n  c + a ≤ c + b`,
    paragraphs: [
      'Tính đơn điệu bên trái của phép cộng: nếu `a ≤ b` thì cộng cùng một số `c` vào bên trái cả hai vế vẫn giữ nguyên chiều bất đẳng thức (`c + a ≤ c + b`).',
    ],
  },
  'Or.inl': {
    token: 'Or.inl',
    qualifiedName: 'Init.Core.Or.inl',
    modulePath: 'Init.Core:103',
    badge: 'Init · constructor',
    codeBlock: `Or.inl {a b : Prop} (h : a) : a ∨ b`,
    paragraphs: [
      'Hàm tạo nhánh trái của phép tuyển `∨`: từ một chứng minh `h : a`, tạo ra ngay chứng minh cho `a ∨ b` mà không cần biết `b` đúng hay sai.',
    ],
  },
  'Or.inr': {
    token: 'Or.inr',
    qualifiedName: 'Init.Core.Or.inr',
    modulePath: 'Init.Core:105',
    badge: 'Init · constructor',
    codeBlock: `Or.inr {a b : Prop} (h : b) : a ∨ b`,
    paragraphs: [
      'Hàm tạo nhánh phải của phép tuyển `∨`: từ một chứng minh `h : b`, tạo ra ngay chứng minh cho `a ∨ b`.',
    ],
  },

  // =========================================================================
  // TỪ KHÓA & KIỂU CỐT LÕI
  // =========================================================================
  theorem: {
    token: 'theorem',
    qualifiedName: 'Lean.Parser.Command.theorem',
    modulePath: 'Lean.Parser.Command · khai báo',
    badge: 'Core · keyword',
    codeBlock: `theorem <tên_định_lý> (x : α) (h : P x) : Q x := by\n  <chứng minh>`,
    paragraphs: [
      'Khai báo một **định lý** toán học có tên, danh sách tham số/giả thiết, mệnh đề kết luận và phần chứng minh được nhân kiểm chứng (kernel) của Lean 4 xác thực tuyệt đối.',
    ],
  },
  lemma: {
    token: 'lemma',
    qualifiedName: 'Mathlib.Tactic.Lemma',
    modulePath: 'Mathlib.Tactic.Lemma · khai báo',
    badge: 'Mathlib · keyword',
    codeBlock: `lemma <tên_bổ_đề> (...) : <mệnh đề> := by\n  <chứng minh>`,
    paragraphs: [
      'Khai báo một **bổ đề** (tương đương hoàn toàn với `theorem` về mặt kiểm chứng, thường dùng cho các kết quả phụ trợ dẫn tới định lý chính).',
    ],
  },
  Prop: {
    token: 'Prop',
    qualifiedName: 'Init.Prelude.Prop',
    modulePath: 'Init.Prelude · Sort 0',
    badge: 'Core · universe',
    codeBlock: `Prop ≡ Sort 0\n  /-- Vũ trụ chứa toàn bộ các mệnh đề logic (P, Q, a = b, x ≤ y). -/`,
    paragraphs: [
      'Vũ trụ `Prop` chứa các **mệnh đề toán học** (tính đúng/sai). Trong Lean 4, mọi chứng minh của cùng một mệnh đề `P : Prop` đều được coi là bằng nhau (tính bất biến chứng minh — *proof irrelevance*).',
    ],
  },
  Type: {
    token: 'Type',
    qualifiedName: 'Init.Prelude.Type',
    modulePath: 'Init.Prelude · Sort (u + 1)',
    badge: 'Core · universe',
    codeBlock: `Type u ≡ Sort (u + 1)\n  /-- Vũ trụ chứa các kiểu đối tượng toán học: ℕ, ℤ, ℝ, Set α, Group G... -/`,
    paragraphs: [
      'Vũ trụ `Type` chứa các kiểu dữ liệu và đối tượng toán học (như `ℕ`, `ℤ`, `ℝ`, `Set α`), phân biệt với vũ trụ mệnh đề `Prop`.',
    ],
  },
  Set: {
    token: 'Set',
    qualifiedName: 'Mathlib.Data.Set.Defs.Set',
    modulePath: 'Mathlib.Data.Set.Defs:34',
    badge: 'Mathlib · def',
    codeBlock: `def Set (α : Type u) : Type u :=\n  /-- Tập hợp các phần tử kiểu α được biểu diễn bằng vị từ đặc trưng. -/\n  α → Prop`,
    paragraphs: [
      'Trong Mathlib, một tập hợp `s : Set α` được định nghĩa thanh lịch như một hàm vị từ `α → Prop` ánh xạ mỗi phần tử `x : α` tới mệnh đề "`x` có thuộc `s` hay không" (`x ∈ s`).',
      'Nhờ biểu diễn này, mọi phép toán tập hợp (`⊆`, `∩`, `∪`, `∖`, phần bù `ᶜ`) đều quy thẳng về các phép toán logic mệnh đề (`→`, `∧`, `∨`, `¬`).',
    ],
  },
  False: {
    token: 'False',
    qualifiedName: 'Init.Core.False',
    modulePath: 'Init.Core:72',
    badge: 'Init · inductive',
    codeBlock: `inductive False : Prop where\n  /-- Kiểu mệnh đề rỗng: không có hàm tạo nào (không thể chứng minh trực tiếp). -/`,
    paragraphs: [
      'Mệnh đề **mâu thuẫn** (`False`) không có hàm tạo nào. Nếu từ giả thiết bạn dẫn ra được `h : False`, thì theo nguyên lý *ex falso quodlibet* (`False.elim`), mọi mệnh đề bất kỳ đều suy ra được.',
    ],
  },
  with: {
    token: 'with',
    qualifiedName: 'Lean.Parser.Tactic.with',
    modulePath: 'Lean.Parser.Tactic · cú pháp nhánh',
    badge: 'Core · keyword',
    codeBlock: `induction n with | zero => ... | succ k ih => ...\nrcases h with ⟨a, b⟩`,
    paragraphs: [
      'Từ khóa `with` mở danh sách đặt tên các biến, giả thiết và nhánh con sau `induction`, `cases` hoặc `rcases`.',
    ],
  },
  at: {
    token: 'at',
    qualifiedName: 'Lean.Parser.Tactic.location',
    modulePath: 'Lean.Parser.Tactic · vị trí áp dụng',
    badge: 'Core · keyword',
    codeBlock: `rw [hexp] at hsq   -- Áp dụng rw lên giả thiết hsq\nsimp at *          -- Rút gọn cả giả thiết lẫn mục tiêu`,
    paragraphs: [
      'Từ khóa `at` chỉ định vị trí tác động của chiến thuật (`rw`, `simp`, `push_neg`...) lên một giả thiết cụ thể thay vì lên mục tiêu `⊢`. Dùng `at *` để áp dụng đồng thời cho toàn bộ ngữ cảnh.',
    ],
  },
  zero: {
    token: 'zero',
    qualifiedName: 'Init.Prelude.Nat.zero',
    modulePath: 'Init.Prelude:413',
    badge: 'Init · constructor',
    codeBlock: `Nat.zero : ℕ   -- Trường hợp cơ sở n = 0 trong quy nạp trên ℕ`,
    paragraphs: [
      'Nhánh cơ sở `zero` đại diện cho giá trị `0` khi chạy `induction` hoặc `cases` trên số tự nhiên `ℕ`.',
    ],
  },
  succ: {
    token: 'succ',
    qualifiedName: 'Init.Prelude.Nat.succ',
    modulePath: 'Init.Prelude:414',
    badge: 'Init · constructor',
    codeBlock: `Nat.succ (k : ℕ) : ℕ   -- Số kế tiếp k + 1 trong bước quy nạp`,
    paragraphs: [
      'Nhánh kế tiếp `succ k ih` đại diện cho `k + 1` trong chứng minh quy nạp trên `ℕ`, đi kèm biến `k : ℕ` và giả thiết quy nạp `ih`.',
    ],
  },
};

export function buildRichDocFromHoverItem(
  item: HoverSymbolInfo,
  fallbackGlossary?: GlossaryEntry
): RichHoverDoc {
  const catalogMatch = RICH_HOVER_CATALOG[item.token];
  if (catalogMatch) {
    // Enrich catalog doc with the line-specific Vietnamese note if different
    const paragraphs = [...catalogMatch.paragraphs];
    if (
      item.vi_note &&
      !paragraphs.some((p) => p.includes(item.vi_note.slice(0, 28)))
    ) {
      paragraphs.push(`Trong dòng lệnh này: ${item.vi_note}`);
    }
    return {
      ...catalogMatch,
      codeBlock:
        item.type_signature && item.type_signature.length > catalogMatch.codeBlock.length
          ? item.type_signature
          : catalogMatch.codeBlock,
      paragraphs,
    };
  }

  const badgeMap: Record<HoverSymbolInfo['kind'], string> = {
    theorem: 'Mathlib · theorem',
    function: 'Lean 4 · def',
    tactic: 'Lean 4 · tactic',
    symbol: 'Core · ký hiệu',
    keyword: 'Core · keyword',
  };

  const moduleGuess = item.token.startsWith('Nat.')
    ? 'Init.Data.Nat.Basic'
    : item.token.startsWith('Set.')
      ? 'Mathlib.Data.Set.Basic'
      : item.token.startsWith('Or.') || item.token.startsWith('And.') || item.token.startsWith('Iff.')
        ? 'Init.Core'
        : item.kind === 'theorem'
          ? 'Mathlib · định lý thư viện'
          : 'Lean 4 · textDocument/hover';

  const paragraphs: string[] = [];
  if (item.vi_note) paragraphs.push(item.vi_note);
  if (fallbackGlossary?.vi_short_desc && fallbackGlossary.vi_short_desc !== item.vi_note) {
    paragraphs.push(fallbackGlossary.vi_short_desc);
  }
  if (item.docstring) {
    paragraphs.push(`Tài liệu gốc: ${item.docstring}`);
  }
  if (paragraphs.length === 0) {
    paragraphs.push(`Thành phần \`${item.token}\` được trích xuất chữ ký kiểu từ Lean 4 Language Server.`);
  }

  return {
    token: item.token,
    qualifiedName: item.token,
    modulePath: moduleGuess,
    badge: badgeMap[item.kind] ?? 'Lean 4 · ký hiệu',
    codeBlock: item.type_signature || item.token,
    paragraphs,
    exampleCode: fallbackGlossary?.example,
    glossaryQuery: fallbackGlossary?.token ?? item.token,
  };
}

export function buildRichDocFromGlossary(entry: GlossaryEntry): RichHoverDoc {
  const catalogMatch = RICH_HOVER_CATALOG[entry.token];
  if (catalogMatch) return catalogMatch;

  return {
    token: entry.token,
    qualifiedName: entry.vi_name,
    modulePath: entry.category === 'symbol' ? 'Core · ký hiệu toán học' : 'Lean 4 · chiến thuật',
    badge: entry.category === 'symbol' ? 'Core · ký hiệu' : 'Lean 4 · tactic',
    codeBlock: entry.example || entry.token,
    paragraphs: [entry.vi_short_desc],
    exampleCode: entry.example,
    glossaryQuery: entry.token,
  };
}
