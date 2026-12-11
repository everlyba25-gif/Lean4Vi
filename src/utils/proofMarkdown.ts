import type { TraditionalProof } from '../types/lean.ts';

function unicodeFormulaToLatex(expr: string): string {
  return expr
    .replace(/∀/g, '\\forall ')
    .replace(/∃/g, '\\exists ')
    .replace(/∈/g, '\\in ')
    .replace(/∉/g, '\\notin ')
    .replace(/⊆/g, '\\subseteq ')
    .replace(/⊂/g, '\\subset ')
    .replace(/∩/g, '\\cap ')
    .replace(/∪/g, '\\cup ')
    .replace(/∖/g, '\\setminus ')
    .replace(/≤/g, '\\le ')
    .replace(/≥/g, '\\ge ')
    .replace(/≠/g, '\\neq ')
    .replace(/↔/g, '\\Leftrightarrow ')
    .replace(/→/g, '\\Rightarrow ')
    .replace(/¬/g, '\\neg ')
    .replace(/∧/g, '\\land ')
    .replace(/∨/g, '\\lor ')
    .replace(/ℕ/g, '\\mathbb{N}')
    .replace(/ℤ/g, '\\mathbb{Z}')
    .replace(/ℝ/g, '\\mathbb{R}')
    .replace(/ℚ/g, '\\mathbb{Q}')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/·/g, '\\cdot ')
    .replace(/\*/g, '\\cdot ');
}

/**
 * Returns the Gemini-generated LaTeX Markdown proof if available, or
 * synthesizes a clean Markdown + KaTeX document from the structured steps
 * (so previously cached SQLite entries also render full math formatting).
 */
export function getProofMarkdown(proof: TraditionalProof): string {
  if (proof.markdown_proof && proof.markdown_proof.trim().length > 0) {
    return proof.markdown_proof.trim();
  }

  const lines: string[] = [];
  lines.push(`### ${proof.heading}`);
  lines.push('');
  if (proof.statement) {
    lines.push(`**Đề bài / Mục tiêu.** ${proof.statement}`);
    lines.push('');
  }
  lines.push('**Chứng minh.**');
  lines.push('');

  for (const step of proof.steps) {
    lines.push(step.math_prose);
    if (step.formula) {
      lines.push('');
      lines.push(`$$${unicodeFormulaToLatex(step.formula)}$$`);
    }
    lines.push('');
  }

  if (proof.conclusion) {
    lines.push(`**Kết luận.** ${proof.conclusion} $\\blacksquare$`);
    lines.push('');
  }

  if (proof.pedagogical_note) {
    lines.push('---');
    lines.push('');
    lines.push(`> **Ghi chú đối chiếu Lean 4:** ${proof.pedagogical_note}`);
  }

  return lines.join('\n').trim();
}
