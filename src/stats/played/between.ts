/*
  how i'd build this: "how much did i play between these two moments?"
  is asked three ways (a month for the summary, 60 days for the home
  page, a week for the wrap), so the reading lives here once.

  steam: the first snapshot in the range and the last one up to its end
  (snapshots land just after midnight, so a day's play shows in the next
  day's). both have to be inside the range, so a range with no snapshot
  of its own never borrows another's. discord: every session that
  overlaps the range, clipped to it. mergeGames puts the two together.
*/
import { mergeGames, type PlayedGame, type SessionMinutes, type Snapshot } from './summarize';

export interface Span {
  start: Date; // inclusive
  end: Date; // exclusive
  startDay: string; // 'YYYY-MM-DD', the first snapshot day to look at
  endDay: string; // the last
}

// discord sessions overlapping [start, end), each clipped to those edges
// (a session still open counts up to the last time it was seen)
export async function sessionMinutesBetween(db: D1Database, start: Date, end: Date): Promise<SessionMinutes[]> {
  const { results } = await db
    .prepare(
      `SELECT game, image, started_at, COALESCE(ended_at, last_seen_at) AS ended_at FROM play_sessions
       WHERE started_at < ? AND COALESCE(ended_at, last_seen_at) > ?`
    )
    .bind(end.toISOString(), start.toISOString())
    .all<{ game: string; image: string | null; started_at: string; ended_at: string }>();
  return results.map((r) => ({
    game: r.game,
    image: r.image,
    minutes: Math.max(0, (Math.min(Date.parse(r.ended_at), end.getTime()) - Math.max(Date.parse(r.started_at), start.getTime())) / 60_000),
  }));
}

export async function snapshotOn(db: D1Database, day: string | null | undefined): Promise<Snapshot[]> {
  if (!day) return [];
  return (await db.prepare('SELECT * FROM steam_snapshots WHERE day = ?').bind(day).all<Snapshot>()).results;
}

// every game played in the span, most played first. withSteam: false
// for a span shorter than a day, which steam's daily totals can't see
export async function gamesBetween(db: D1Database, span: Span, withSteam = true): Promise<PlayedGame[]> {
  const edge = (pick: 'MIN' | 'MAX') =>
    db
      .prepare(`SELECT ${pick}(day) AS day FROM steam_snapshots WHERE day >= ? AND day <= ?`)
      .bind(span.startDay, span.endDay)
      .first<{ day: string | null }>()
      .then((row) => snapshotOn(db, row?.day));
  const [first, last, sessions] = await Promise.all([
    withSteam ? edge('MIN') : [],
    withSteam ? edge('MAX') : [],
    // sessions failing (say, the table isn't there yet) still leaves steam's hours
    sessionMinutesBetween(db, span.start, span.end).catch(() => []),
  ]);
  return mergeGames(first, last, sessions);
}
