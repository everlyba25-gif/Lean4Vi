export interface ParsedHypothesis {
  raw: string;
  name: string;
  type: string;
  status: 'unchanged' | 'added' | 'modified';
}

export interface ParsedGoalTarget {
  expression: string;
  status: 'unchanged' | 'modified' | 'added';
}

export interface ParsedGoalCase {
  caseName: string | null;
  hypotheses: ParsedHypothesis[];
  target: ParsedGoalTarget | null;
}

export interface ParsedProofState {
  empty: boolean;
  unopened: boolean;
  accomplished: boolean;
  cases: ParsedGoalCase[];
}

function parseSingleState(raw: string | null): ParsedProofState {
  if (!raw || !raw.trim()) {
    return { empty: true, unopened: false, accomplished: false, cases: [] };
  }

  const trimmed = raw.trim();
  if (/^goals?\s+accomplished/i.test(trimmed) || /^no\s+goals/i.test(trimmed)) {
    return { empty: false, unopened: false, accomplished: true, cases: [] };
  }
  if (/^chưa mở khối/i.test(trimmed)) {
    return { empty: false, unopened: true, accomplished: false, cases: [] };
  }

  const blocks = trimmed.split(/\n\s*\n/).filter((b) => b.trim().length > 0);
  const cases: ParsedGoalCase[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    let caseName: string | null = null;
    const hypotheses: ParsedHypothesis[] = [];
    let target: ParsedGoalTarget | null = null;

    for (const line of lines) {
      if (line.startsWith('case ')) {
        caseName = line.slice(5).trim();
      } else if (line.startsWith('⊢')) {
        const expr = line.slice(1).trim();
        target = { expression: expr, status: 'unchanged' };
      } else if (line.includes(':')) {
        const colonIdx = line.indexOf(':');
        const name = line.slice(0, colonIdx).trim();
        const type = line.slice(colonIdx + 1).trim();
        hypotheses.push({ raw: line, name, type, status: 'unchanged' });
      } else if (target) {
        // Continuation line for long goal expression
        target.expression = `${target.expression} ${line}`;
      } else {
        hypotheses.push({ raw: line, name: '', type: line, status: 'unchanged' });
      }
    }

    cases.push({ caseName, hypotheses, target });
  }

  return { empty: false, unopened: false, accomplished: false, cases };
}

export function computeGoalDiff(
  goalBefore: string | null,
  goalAfter: string | null
): {
  before: ParsedProofState;
  after: ParsedProofState;
  addedHypothesesCount: number;
  goalChanged: boolean;
} {
  const before = parseSingleState(goalBefore);
  const after = parseSingleState(goalAfter);

  const beforeHypByRaw = new Set<string>();
  const beforeHypByName = new Map<string, string>();
  const beforeTargets = new Set<string>();

  for (const c of before.cases) {
    for (const h of c.hypotheses) {
      beforeHypByRaw.add(h.raw);
      if (h.name) {
        beforeHypByName.set(h.name, h.type);
      }
    }
    if (c.target) {
      beforeTargets.add(c.target.expression);
    }
  }

  let addedHypothesesCount = 0;
  let goalChanged = false;

  if (!before.empty && !before.unopened && !after.empty && !after.accomplished) {
    for (const c of after.cases) {
      for (const h of c.hypotheses) {
        if (beforeHypByRaw.has(h.raw)) {
          h.status = 'unchanged';
        } else if (h.name && beforeHypByName.has(h.name)) {
          h.status = 'modified';
        } else {
          h.status = 'added';
          addedHypothesesCount += 1;
        }
      }
      if (c.target) {
        if (!beforeTargets.has(c.target.expression)) {
          c.target.status = 'modified';
          goalChanged = true;
        }
      }
    }
  } else if (before.unopened && !after.empty) {
    for (const c of after.cases) {
      for (const h of c.hypotheses) {
        h.status = 'added';
        addedHypothesesCount += 1;
      }
      if (c.target) {
        c.target.status = 'added';
        goalChanged = true;
      }
    }
  } else if (after.accomplished) {
    goalChanged = true;
  }

  return { before, after, addedHypothesesCount, goalChanged };
}
