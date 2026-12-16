/*
  how i'd build this: every collector ends the same way, writing one row
  per stat per month into monthly_summaries. this is that one sql
  statement, shared, so the shape of a summary row lives in one place.
*/
import type { Highlight } from '../lib/summaries';
import type { StatKey } from '../stats';

export interface Summary {
  value: number;
  status: 'ready' | 'approx';
  note: string | null;
  highlight: Highlight | null;
}

// 'wished' is still collected, just no longer a row on the home page
export function upsertSummary(db: D1Database, month: string, stat: StatKey | 'wished', summary: Summary) {
  return db
    .prepare(
      `INSERT INTO monthly_summaries (month, stat, value, status, note, highlight, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (month, stat) DO UPDATE SET value = excluded.value, status = excluded.status, note = excluded.note,
         highlight = excluded.highlight, updated_at = excluded.updated_at`
    )
    .bind(month, stat, summary.value, summary.status, summary.note, summary.highlight ? JSON.stringify(summary.highlight) : null, new Date().toISOString());
}
