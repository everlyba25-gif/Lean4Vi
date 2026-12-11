import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import type {
  GlossaryEntry,
  HoverSymbolInfo,
  LessonDetail,
  LessonSummary,
  LessonTopic,
  LineAnnotation,
  TraditionalProof,
} from '../types/lean.ts';
import { SEED_GLOSSARY, SEED_LESSONS } from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const DB_PATH = path.join(DATA_DIR, 'lean4vi.sqlite');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function sha256(content: string): string {
  return crypto.createHash('sha256').update(content.trim(), 'utf8').digest('hex');
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS lessons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      topic TEXT NOT NULL,
      difficulty TEXT NOT NULL DEFAULT 'Cơ bản',
      raw_code TEXT NOT NULL,
      code_hash TEXT UNIQUE NOT NULL,
      status TEXT NOT NULL DEFAULT 'ready',
      is_builtin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS line_annotations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      line_num INTEGER NOT NULL,
      code_text TEXT NOT NULL,
      goal_before TEXT,
      goal_after TEXT,
      hover_json TEXT NOT NULL DEFAULT '[]',
      vi_summary TEXT NOT NULL DEFAULT '',
      vi_detail TEXT NOT NULL DEFAULT '',
      has_state_change INTEGER NOT NULL DEFAULT 0,
      UNIQUE(lesson_id, line_num)
    );

    CREATE TABLE IF NOT EXISTS glossary (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL,
      vi_name TEXT NOT NULL,
      vi_short_desc TEXT NOT NULL,
      example TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS proof_prose_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      start_line INTEGER NOT NULL,
      end_line INTEGER NOT NULL,
      code_hash TEXT NOT NULL,
      prose_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(lesson_id, start_line, end_line, code_hash)
    );

    CREATE INDEX IF NOT EXISTS idx_annotations_lesson ON line_annotations(lesson_id, line_num);
    CREATE INDEX IF NOT EXISTS idx_lessons_topic ON lessons(topic);
    CREATE INDEX IF NOT EXISTS idx_prose_cache_lookup ON proof_prose_cache(lesson_id, start_line, end_line);
  `);
}

function seedDatabase() {
  const insertGlossary = db.prepare(`
    INSERT OR IGNORE INTO glossary (token, category, vi_name, vi_short_desc, example)
    VALUES (@token, @category, @vi_name, @vi_short_desc, @example)
  `);

  const seedGlossaryTx = db.transaction((items: GlossaryEntry[]) => {
    for (const item of items) {
      insertGlossary.run(item);
    }
  });
  seedGlossaryTx(SEED_GLOSSARY);

  const checkLesson = db.prepare('SELECT id FROM lessons WHERE code_hash = ?');
  const insertLesson = db.prepare(`
    INSERT INTO lessons (title, topic, difficulty, raw_code, code_hash, status, is_builtin, created_at)
    VALUES (@title, @topic, @difficulty, @raw_code, @code_hash, 'ready', 1, @created_at)
  `);
  const insertAnnotation = db.prepare(`
    INSERT INTO line_annotations (
      lesson_id, line_num, code_text, goal_before, goal_after,
      hover_json, vi_summary, vi_detail, has_state_change
    )
    VALUES (
      @lesson_id, @line_num, @code_text, @goal_before, @goal_after,
      @hover_json, @vi_summary, @vi_detail, @has_state_change
    )
  `);

  const seedLessonsTx = db.transaction(() => {
    const now = new Date().toISOString();
    for (const lesson of SEED_LESSONS) {
      const codeHash = sha256(lesson.raw_code);
      const existing = checkLesson.get(codeHash) as { id: number } | undefined;
      if (existing) continue;

      const result = insertLesson.run({
        title: lesson.title,
        topic: lesson.topic,
        difficulty: lesson.difficulty,
        raw_code: lesson.raw_code,
        code_hash: codeHash,
        created_at: now,
      });

      const lessonId = Number(result.lastInsertRowid);
      const lines = lesson.raw_code.split('\n');
      const annMap = new Map(lesson.annotations.map((a) => [a.line_num, a]));

      for (let i = 0; i < lines.length; i++) {
        const lineNum = i + 1;
        const codeText = lines[i];
        const explicit = annMap.get(lineNum);
        if (explicit) {
          insertAnnotation.run({
            lesson_id: lessonId,
            line_num: lineNum,
            code_text: codeText,
            goal_before: explicit.goal_before,
            goal_after: explicit.goal_after,
            hover_json: JSON.stringify(explicit.hover_items),
            vi_summary: explicit.vi_summary,
            vi_detail: explicit.vi_detail,
            has_state_change: explicit.has_state_change ? 1 : 0,
          });
        } else {
          const trimmed = codeText.trim();
          const isComment = trimmed.startsWith('--') || trimmed.startsWith('/-');
          insertAnnotation.run({
            lesson_id: lessonId,
            line_num: lineNum,
            code_text: codeText,
            goal_before: null,
            goal_after: null,
            hover_json: '[]',
            vi_summary: isComment
              ? 'Dòng chú thích giải thích ngữ cảnh bài toán.'
              : 'Dòng khai báo cấu trúc hoặc chữ ký định lý (không thay đổi mục tiêu trực tiếp).',
            vi_detail: isComment
              ? 'Trình kiểm chứng Lean 4 bỏ qua dòng chú thích này khi phân tích trạng thái chứng minh.'
              : 'Phần đầu khai báo tên định lý, kiểu tham số hoặc ngắt dòng cú pháp trước khi bắt đầu bước tactic.',
            has_state_change: 0,
          });
        }
      }
    }
  });

  seedLessonsTx();
}

initSchema();
seedDatabase();

interface LessonRow {
  id: number;
  title: string;
  topic: LessonTopic;
  difficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao';
  raw_code: string;
  code_hash: string;
  status: string;
  is_builtin: number;
  created_at: string;
  step_count?: number;
}

interface AnnotationRow {
  id: number;
  lesson_id: number;
  line_num: number;
  code_text: string;
  goal_before: string | null;
  goal_after: string | null;
  hover_json: string;
  vi_summary: string;
  vi_detail: string;
  has_state_change: number;
}

function parseHoverJson(raw: string): HoverSymbolInfo[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function listLessons(topic?: string): LessonSummary[] {
  const baseQuery = `
    SELECT
      l.id, l.title, l.topic, l.difficulty, l.raw_code, l.code_hash,
      l.status, l.is_builtin, l.created_at,
      SUM(CASE WHEN a.has_state_change = 1 THEN 1 ELSE 0 END) AS step_count
    FROM lessons l
    LEFT JOIN line_annotations a ON a.lesson_id = l.id
    ${topic ? 'WHERE l.topic = ?' : ''}
    GROUP BY l.id
    ORDER BY l.is_builtin ASC, CASE WHEN l.is_builtin = 0 THEN -l.id ELSE l.id END ASC
  `;

  const rows = (topic
    ? db.prepare(baseQuery).all(topic)
    : db.prepare(baseQuery).all()) as LessonRow[];

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    topic: row.topic,
    difficulty: row.difficulty,
    code_hash: row.code_hash,
    status: row.status,
    created_at: row.created_at,
    step_count: Number(row.step_count ?? 0),
    line_count: row.raw_code.split('\n').length,
    is_builtin: row.is_builtin === 1,
  }));
}

export function getLessonById(id: number): LessonDetail | null {
  const row = db.prepare('SELECT * FROM lessons WHERE id = ?').get(id) as LessonRow | undefined;
  if (!row) return null;

  const annRows = db
    .prepare('SELECT * FROM line_annotations WHERE lesson_id = ? ORDER BY line_num ASC')
    .all(id) as AnnotationRow[];

  const annotations: LineAnnotation[] = annRows.map((a) => ({
    id: a.id,
    lesson_id: a.lesson_id,
    line_num: a.line_num,
    code_text: a.code_text,
    goal_before: a.goal_before,
    goal_after: a.goal_after,
    hover_items: parseHoverJson(a.hover_json),
    vi_summary: a.vi_summary,
    vi_detail: a.vi_detail,
    has_state_change: a.has_state_change === 1,
  }));

  return {
    id: row.id,
    title: row.title,
    topic: row.topic,
    difficulty: row.difficulty,
    raw_code: row.raw_code,
    code_hash: row.code_hash,
    status: row.status,
    created_at: row.created_at,
    step_count: annotations.filter((a) => a.has_state_change).length,
    line_count: row.raw_code.split('\n').length,
    is_builtin: row.is_builtin === 1,
    line_annotations: annotations,
  };
}

export function getLessonByHash(codeHash: string): LessonDetail | null {
  const row = db
    .prepare('SELECT id FROM lessons WHERE code_hash = ?')
    .get(codeHash) as { id: number } | undefined;
  if (!row) return null;
  return getLessonById(row.id);
}

export function saveAnalyzedLesson(params: {
  title: string;
  topic: LessonTopic;
  difficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao';
  raw_code: string;
  code_hash: string;
  annotations: LineAnnotation[];
}): LessonDetail {
  const insertLesson = db.prepare(`
    INSERT INTO lessons (title, topic, difficulty, raw_code, code_hash, status, is_builtin, created_at)
    VALUES (@title, @topic, @difficulty, @raw_code, @code_hash, 'ready', 0, @created_at)
  `);

  const insertAnn = db.prepare(`
    INSERT INTO line_annotations (
      lesson_id, line_num, code_text, goal_before, goal_after,
      hover_json, vi_summary, vi_detail, has_state_change
    )
    VALUES (
      @lesson_id, @line_num, @code_text, @goal_before, @goal_after,
      @hover_json, @vi_summary, @vi_detail, @has_state_change
    )
  `);

  const tx = db.transaction(() => {
    const res = insertLesson.run({
      title: params.title,
      topic: params.topic,
      difficulty: params.difficulty,
      raw_code: params.raw_code,
      code_hash: params.code_hash,
      created_at: new Date().toISOString(),
    });
    const lessonId = Number(res.lastInsertRowid);
    for (const ann of params.annotations) {
      insertAnn.run({
        lesson_id: lessonId,
        line_num: ann.line_num,
        code_text: ann.code_text,
        goal_before: ann.goal_before,
        goal_after: ann.goal_after,
        hover_json: JSON.stringify(ann.hover_items ?? []),
        vi_summary: ann.vi_summary,
        vi_detail: ann.vi_detail,
        has_state_change: ann.has_state_change ? 1 : 0,
      });
    }
    return lessonId;
  });

  const newId = tx();
  db.pragma('wal_checkpoint(TRUNCATE)');
  return getLessonById(newId)!;
}

/**
 * Lossless persistence for async background jobs:
 * Immediately stores 100% of raw_code and all 1..N verbatim lines in SQLite before any LLM call runs.
 * Subsequent chunks incrementally update only their assigned line_num rows without ever altering code_text.
 */
export function createAnalyzingLessonShell(params: {
  title: string;
  topic: LessonTopic;
  difficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao';
  raw_code: string;
  code_hash: string;
  initial_annotations: LineAnnotation[];
}): LessonDetail {
  const existing = getLessonByHash(params.code_hash);
  if (existing) {
    return existing;
  }

  const insertLesson = db.prepare(`
    INSERT INTO lessons (title, topic, difficulty, raw_code, code_hash, status, is_builtin, created_at)
    VALUES (@title, @topic, @difficulty, @raw_code, @code_hash, 'analyzing', 0, @created_at)
  `);

  const insertAnn = db.prepare(`
    INSERT INTO line_annotations (
      lesson_id, line_num, code_text, goal_before, goal_after,
      hover_json, vi_summary, vi_detail, has_state_change
    )
    VALUES (
      @lesson_id, @line_num, @code_text, @goal_before, @goal_after,
      @hover_json, @vi_summary, @vi_detail, @has_state_change
    )
  `);

  const tx = db.transaction(() => {
    const res = insertLesson.run({
      title: params.title,
      topic: params.topic,
      difficulty: params.difficulty,
      raw_code: params.raw_code,
      code_hash: params.code_hash,
      created_at: new Date().toISOString(),
    });
    const lessonId = Number(res.lastInsertRowid);
    for (const ann of params.initial_annotations) {
      insertAnn.run({
        lesson_id: lessonId,
        line_num: ann.line_num,
        code_text: ann.code_text,
        goal_before: ann.goal_before,
        goal_after: ann.goal_after,
        hover_json: JSON.stringify(ann.hover_items ?? []),
        vi_summary: ann.vi_summary,
        vi_detail: ann.vi_detail,
        has_state_change: ann.has_state_change ? 1 : 0,
      });
    }
    return lessonId;
  });

  const newId = tx();
  db.pragma('wal_checkpoint(TRUNCATE)');
  return getLessonById(newId)!;
}

export function updateLessonAnnotationsBatch(
  lessonId: number,
  annotations: Array<Omit<LineAnnotation, 'code_text'>>
): void {
  const updateStmt = db.prepare(`
    UPDATE line_annotations
    SET
      goal_before = @goal_before,
      goal_after = @goal_after,
      hover_json = @hover_json,
      vi_summary = @vi_summary,
      vi_detail = @vi_detail,
      has_state_change = @has_state_change
    WHERE lesson_id = @lesson_id AND line_num = @line_num
  `);

  const tx = db.transaction(() => {
    for (const ann of annotations) {
      updateStmt.run({
        lesson_id: lessonId,
        line_num: ann.line_num,
        goal_before: ann.goal_before,
        goal_after: ann.goal_after,
        hover_json: JSON.stringify(ann.hover_items ?? []),
        vi_summary: ann.vi_summary,
        vi_detail: ann.vi_detail,
        has_state_change: ann.has_state_change ? 1 : 0,
      });
    }
  });

  tx();
  db.pragma('wal_checkpoint(TRUNCATE)');
}

export function updateLessonStatus(
  lessonId: number,
  status: 'analyzing' | 'ready' | 'partial'
): void {
  db.prepare('UPDATE lessons SET status = ? WHERE id = ?').run(status, lessonId);
  db.pragma('wal_checkpoint(TRUNCATE)');
}

export function restoreCustomLessonIfMissing(params: {
  title: string;
  topic: LessonTopic;
  difficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao';
  raw_code: string;
  annotations: LineAnnotation[];
}): LessonDetail {
  const codeHash = sha256(params.raw_code);
  const existing = getLessonByHash(codeHash);
  if (existing) return existing;

  return saveAnalyzedLesson({
    title: params.title,
    topic: params.topic,
    difficulty: params.difficulty,
    raw_code: params.raw_code,
    code_hash: codeHash,
    annotations: params.annotations,
  });
}

export function deleteCustomLesson(id: number): boolean {
  const info = db
    .prepare('DELETE FROM lessons WHERE id = ? AND is_builtin = 0')
    .run(id);
  if (info.changes > 0) {
    db.pragma('wal_checkpoint(TRUNCATE)');
  }
  return info.changes > 0;
}

export function listGlossary(): GlossaryEntry[] {
  return db
    .prepare('SELECT id, token, category, vi_name, vi_short_desc, example FROM glossary ORDER BY category ASC, id ASC')
    .all() as GlossaryEntry[];
}

export function getDbStats() {
  const lessonsCount = (db.prepare('SELECT COUNT(*) AS c FROM lessons').get() as { c: number }).c;
  const annotationsCount = (
    db.prepare('SELECT COUNT(*) AS c FROM line_annotations').get() as { c: number }
  ).c;
  const glossaryCount = (db.prepare('SELECT COUNT(*) AS c FROM glossary').get() as { c: number }).c;
  const topics = db
    .prepare('SELECT topic, COUNT(*) AS count FROM lessons GROUP BY topic ORDER BY count DESC')
    .all() as Array<{ topic: string; count: number }>;

  return {
    lessons_count: lessonsCount,
    annotations_count: annotationsCount,
    glossary_count: glossaryCount,
    topics,
  };
}

export function getCachedTraditionalProof(
  lessonId: number,
  startLine: number,
  endLine: number,
  codeHash: string
): TraditionalProof | null {
  const row = db
    .prepare(
      `SELECT prose_json FROM proof_prose_cache
       WHERE lesson_id = ? AND start_line = ? AND end_line = ? AND code_hash = ?`
    )
    .get(lessonId, startLine, endLine, codeHash) as { prose_json: string } | undefined;

  if (!row) return null;
  try {
    return JSON.parse(row.prose_json) as TraditionalProof;
  } catch {
    return null;
  }
}

export function saveCachedTraditionalProof(
  lessonId: number,
  startLine: number,
  endLine: number,
  codeHash: string,
  proof: TraditionalProof
): void {
  db.prepare(
    `INSERT INTO proof_prose_cache (lesson_id, start_line, end_line, code_hash, prose_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(lesson_id, start_line, end_line, code_hash)
     DO UPDATE SET prose_json = excluded.prose_json, created_at = excluded.created_at`
  ).run(lessonId, startLine, endLine, codeHash, JSON.stringify(proof), new Date().toISOString());
  db.pragma('wal_checkpoint(TRUNCATE)');
}

