/*
  how i'd build this: the newest wrap i published, as lines of pieces a
  page can draw. it counts as current for SHOW_FOR_DAYS after publishing
  (long enough to reach the next sunday's). nothing on the site shows it
  yet: the intro stays the live sentence, and the wrap's spot is still
  to be decided.
*/
import { parseWrapLines, type WrapPart } from '../wrap/check';

export interface Wrap {
  week: string; // the monday, 'YYYY-MM-DD'
  lines: WrapPart[][];
}
import { SHOW_FOR_DAYS } from '../wrap/knobs';

export async function publishedWrap(db: D1Database): Promise<Wrap | null> {
  try {
    const since = new Date(Date.now() - SHOW_FOR_DAYS * 86_400_000).toISOString();
    const row = await db
      .prepare("SELECT week, sentence FROM weekly_wraps WHERE status = 'published' AND published_at >= ? ORDER BY week DESC LIMIT 1")
      .bind(since)
      .first<{ week: string; sentence: string }>();
    if (!row) return null;
    // keep "3 hr 10 min" and "40 plays" whole when the sentence wraps
    const together = (text: string) =>
      text.replace(/(\d) (?=hrs?\b|hours?\b|min\b|minutes?\b|plays?\b|times\b|songs?\b|stars?\b)/g, '$1\u00a0').replace(/\b(hrs?) (?=\d)/g, '$1\u00a0');
    const lines = parseWrapLines(row.sentence).map((line) =>
      line.map((part) => ('text' in part ? { text: together(part.text) } : part))
    );
    return { week: row.week, lines };
  } catch {
    return null; // table not there yet
  }
}
