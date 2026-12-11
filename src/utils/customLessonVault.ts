import type { LessonDetail } from '../types/lean.ts';

const VAULT_STORAGE_KEY = 'lean4vi_custom_lessons_v1';

export function loadVaultLessons(): LessonDetail[] {
  try {
    const raw = window.localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LessonDetail[]) : [];
  } catch {
    return [];
  }
}

function writeVaultLessons(items: LessonDetail[]): void {
  const copy = [...items];
  while (copy.length > 0) {
    try {
      window.localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(copy));
      return;
    } catch {
      // Evict the oldest custom lesson and retry so the newest (possibly large) lesson is never dropped
      copy.pop();
    }
  }
}

export function upsertVaultLesson(lesson: LessonDetail): void {
  if (lesson.is_builtin) return;
  const current = loadVaultLessons();
  const filtered = current.filter((item) => item.code_hash !== lesson.code_hash);
  writeVaultLessons([lesson, ...filtered].slice(0, 50));
}

export function removeVaultLessonByHash(codeHash: string): void {
  const current = loadVaultLessons();
  const next = current.filter((item) => item.code_hash !== codeHash);
  if (next.length !== current.length) {
    writeVaultLessons(next);
  }
}
