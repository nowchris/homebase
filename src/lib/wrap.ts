/*
  how i'd build this: the newest wrap i published, as pieces the intro can
  draw. it stays up for SHOW_FOR_DAYS after publishing (long enough to
  reach the next sunday's), then the live sentence takes back over.
*/
import { parseWrap, type WrapPart } from '../wrap/check';
import { SHOW_FOR_DAYS } from '../wrap/knobs';

export async function publishedWrap(db: D1Database): Promise<WrapPart[] | null> {
  try {
    const since = new Date(Date.now() - SHOW_FOR_DAYS * 86_400_000).toISOString();
    const row = await db
      .prepare("SELECT sentence FROM weekly_wraps WHERE status = 'published' AND published_at >= ? ORDER BY week DESC LIMIT 1")
      .bind(since)
      .first<{ sentence: string }>();
    if (!row) return null;
    // keep "3 hr 10 min" and "40 plays" whole when the sentence wraps
    const together = (text: string) =>
      text.replace(/(\d) (?=hrs?\b|hours?\b|min\b|minutes?\b|plays?\b|times\b|songs?\b|stars?\b)/g, '$1\u00a0').replace(/\b(hrs?) (?=\d)/g, '$1\u00a0');
    return parseWrap(row.sentence).map((part) => ('text' in part ? { text: together(part.text) } : part));
  } catch {
    return null; // table not there yet
  }
}
