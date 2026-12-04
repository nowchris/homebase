/*
  how i'd build this: once a day, just after midnight eastern, save every
  game's lifetime playtime, then redo this month and last month from the
  snapshots. 200-odd rows a day is nothing for D1, and keeping every
  snapshot means any month can be recomputed later.
*/
import type { Collector } from '../../collectors';
import { upsertSummary } from '../../collectors/summary';
import { easternTime, monthKey, previousMonth } from '../../lib/months';
import { getAppDetails, getOwnedGames } from '../../lib/steam';
import { SNAPSHOT_HOUR, SNAPSHOT_MINUTE } from './knobs';
import { summarizePlayed, type Snapshot } from './summarize';

// the eastern date of a moment, 'YYYY-MM-DD'
const easternDay = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

const nextMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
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
  if (list.length < 1) return null;

  const snap = (day: string) =>
    db.prepare('SELECT * FROM steam_snapshots WHERE day = ?').bind(day).all<Snapshot>().then((r) => r.results);
  const [start, end] = await Promise.all([snap(list[0]), snap(list[list.length - 1])]);

  const result = summarizePlayed(month, start, end);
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
  due: (now) => {
    const { hour, minute } = easternTime(now);
    return hour === SNAPSHOT_HOUR && minute === SNAPSHOT_MINUTE;
  },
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
