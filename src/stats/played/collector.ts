/*
  how i'd build this: once a day, just after midnight eastern, save every
  game's lifetime playtime, then redo this month and last month from the
  snapshots. 200-odd rows a day is nothing for D1, and keeping every
  snapshot means any month can be recomputed later.
*/
import type { Collector } from '../../collectors';
import { dailyAt } from '../../collectors/schedule';
import { upsertSummary } from '../../collectors/summary';
import { easternDay, monthKey, monthRange, nextMonth, previousMonth, type MonthKey } from '../../lib/months';
import { getAppDetails, getOwnedGames } from '../../lib/steam';
import { SNAPSHOT_HOUR, SNAPSHOT_MINUTE } from './knobs';
import { sessionMinutesBetween, snapshotOn } from './between';
import { summarizePlayed } from './summarize';

const sessionMinutes = (db: D1Database, month: string) => {
  const { start, end } = monthRange(month as MonthKey);
  return sessionMinutesBetween(db, start, end);
};

export async function resummarizePlayed(db: D1Database, month: string) {
  const days = await db
    .prepare(
      `SELECT DISTINCT day FROM steam_snapshots
       WHERE (day >= ? AND day < ?) OR day = ?
       ORDER BY day`
    )
    .bind(`${month}-01`, `${nextMonth(month)}-01`, `${nextMonth(month)}-01`)
    .all<{ day: string }>();
  const list = days.results.map((d) => d.day);

  const [start, end, sessions] = await Promise.all([
    snapshotOn(db, list[0]),
    snapshotOn(db, list[list.length - 1]),
    sessionMinutes(db, month),
  ]);

  const result = summarizePlayed(month, start, end, sessions);
  if (!result) return null;
  const { topAppid, ...summary } = result;
  // the most played game's real banner (one store request), in place of the guessed one
  if (summary.highlight && topAppid) {
    const details = await getAppDetails(topAppid).catch(() => null);
    if (details?.image) summary.highlight.image = details.image;
  }
  return upsertSummary(db, month, 'played', summary);
}

export const played: Collector = {
  name: 'played',
  due: dailyAt(SNAPSHOT_HOUR, SNAPSHOT_MINUTE),
  async run(env, now) {
    const games = await getOwnedGames(env);
    const day = easternDay(now);

    await env.DB.batch(
      games.map((g) =>
        env.DB.prepare('INSERT OR REPLACE INTO steam_snapshots (day, appid, name, minutes) VALUES (?, ?, ?, ?)').bind(
          day,
          g.appid,
          g.name,
          g.playtime_forever
        )
      )
    );

    const month = monthKey(now);
    const updates = (await Promise.all([resummarizePlayed(env.DB, month), resummarizePlayed(env.DB, previousMonth(month))])).filter(
      (s) => s !== null
    );
    if (updates.length) await env.DB.batch(updates);
    return games.length;
  },
};
