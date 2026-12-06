/*
  how i'd build this: the bag on the site is the last one i told the bot
  about (the newest row, by id: a /brew with an earlier "since" date is
  still the current bag). a missing table or an empty one means the
  aside doesn't render.
*/
import { easternDay } from './months';

export interface Brew {
  bean: string;
  roaster: string | null;
  origin: string | null;
  notes: string | null;
  since: string; // 'YYYY-MM-DD', eastern
}

export async function currentBrew(db: D1Database): Promise<Brew | null> {
  try {
    const row = await db
      .prepare('SELECT bean, roaster, origin, notes, started_at FROM brews ORDER BY id DESC LIMIT 1')
      .first<Omit<Brew, 'since'> & { started_at: string }>();
    if (!row) return null;
    const { started_at, ...brew } = row;
    return { ...brew, since: easternDay(new Date(started_at)) };
  } catch {
    return null;
  }
}
