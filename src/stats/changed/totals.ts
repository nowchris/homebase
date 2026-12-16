/*
  how i'd build this: the reading side of code_changes, shared by the home
  page and the nightly rank job. a file edited on five days is still one
  file, so these count distinct files rather than adding days up.
*/
import { addDays } from '../../lib/months.ts';

// distinct files and total lines in [startDay, endDay)
export async function changedBetween(db: D1Database, startDay: string, endDay: string) {
  const row = await db
    .prepare('SELECT COUNT(DISTINCT file) AS files, COALESCE(SUM(lines), 0) AS lines FROM code_changes WHERE day >= ? AND day < ?')
    .bind(startDay, endDay)
    .first<{ files: number; lines: number }>();
  return { files: row?.files ?? 0, lines: row?.lines ?? 0 };
}

export async function firstChangedDay(db: D1Database): Promise<string | null> {
  const row = await db.prepare('SELECT MIN(day) AS day FROM code_changes').first<{ day: string | null }>();
  return row?.day ?? null;
}

// for each of `days` (newest first): files changed in the stretch ending that day.
// one read, then the stretches are worked out here rather than a query each
export async function changedTotals(db: D1Database, days: string[], windowDays: number): Promise<Record<string, number>> {
  const since = await firstChangedDay(db);
  const { results } = await db
    .prepare('SELECT day, file FROM code_changes WHERE day >= ?')
    .bind(addDays(days[days.length - 1], -(windowDays - 1)))
    .all<{ day: string; file: string }>();
  const totals: Record<string, number> = {};
  for (const day of days) {
    const from = addDays(day, -(windowDays - 1));
    // a stretch that began before the history did isn't a fair one
    if (!since || from < since) continue;
    totals[day] = new Set(results.filter((r) => r.day >= from && r.day <= day).map((r) => r.file)).size;
  }
  return totals;
}
