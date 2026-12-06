/*
  how i'd build this: two sources, merged per game.

  steam only knows lifetime totals, so a steam game's month is "totals at
  the end of the month minus totals at the start". the start is the
  snapshot taken just after midnight on the 1st; the end is the one taken
  on the 1st of the next month, or the newest one if the month is going.

  discord sessions (play_sessions) cover every game discord sees, steam or
  not (tft, marvel rivals launched outside steam…), with exact times.

  a steam game can show up in both, so each game counts the larger of the
  two, never the sum. that way a session discord missed is still covered
  by steam, and a non-steam game still counts.

  if the first steam snapshot of a month isn't from the 1st (december
  2026, when collection started on the 2nd), hours before it are missing,
  so the row is marked approximate rather than pretending it's exact.
*/
import type { Summary } from '../../collectors/summary';
import { headerImage } from '../../lib/steam';

export interface Snapshot {
  day: string;
  appid: number;
  name: string;
  minutes: number;
}

// one discord session's minutes, already clipped to the month
export interface SessionMinutes {
  game: string;
  minutes: number;
  image: string | null;
}

// steam says "FINAL FANTASY RESONANCE", discord says "Final Fantasy Resonance"
const sameGame = (name: string) => name.toLowerCase().replace(/[™®©]/g, '').trim();

// one game's minutes after merging steam and discord
export interface PlayedGame {
  name: string;
  minutes: number;
  appid: number | null;
  image: string | null;
}

// steam's growth between two snapshots plus discord's sessions, merged per
// game (the larger of the two), most played first. shared by the monthly
// summary and the home page's 60-day window.
export function mergeGames(start: Snapshot[], end: Snapshot[], sessions: SessionMinutes[]): PlayedGame[] {
  const games = new Map<string, PlayedGame>();

  // steam: each game's growth (a game bought in between starts from 0)
  const before = new Map(start.map((s) => [s.appid, s.minutes]));
  for (const s of end) {
    const delta = s.minutes - (before.get(s.appid) ?? 0);
    if (delta > 0) games.set(sameGame(s.name), { name: s.name, minutes: delta, appid: s.appid, image: headerImage(s.appid) });
  }

  // discord: add each session to its game, then keep whichever source saw more
  const fromSessions = new Map<string, { name: string; minutes: number; image: string | null }>();
  for (const s of sessions) {
    const key = sameGame(s.game);
    const g = fromSessions.get(key) ?? { name: s.game, minutes: 0, image: s.image };
    g.minutes += s.minutes;
    fromSessions.set(key, g);
  }
  for (const [key, g] of fromSessions) {
    const steam = games.get(key);
    if (!steam) games.set(key, { ...g, appid: null });
    else if (g.minutes > steam.minutes) steam.minutes = g.minutes;
  }

  return [...games.values()].filter((g) => g.minutes > 0).sort((a, b) => b.minutes - a.minutes);
}

// topAppid comes back too, so the collector can look up that one game's real banner
export function summarizePlayed(
  month: string,
  start: Snapshot[],
  end: Snapshot[],
  sessions: SessionMinutes[] = []
): (Summary & { topAppid: number | null }) | null {
  if ((!start.length || !end.length) && !sessions.length) return null;

  const played = mergeGames(start, end, sessions);
  const minutes = played.reduce((sum, g) => sum + g.minutes, 0);
  const top = played[0];
  const fromFirst = start[0]?.day === `${month}-01`;

  return {
    topAppid: top?.appid ?? null,
    value: Math.round(minutes / 60),
    status: fromFirst ? 'ready' : 'approx',
    note: null,
    highlight: top
      ? {
          kicker: 'Most played game',
          title: top.name,
          sub: `${Math.max(1, Math.round(top.minutes / 60))} of ${Math.max(1, Math.round(minutes / 60))} hours`,
          meta: played.length > 1 ? `${played.length} games this month` : top.appid ? 'Steam' : 'Discord',
          image: top.image,
          url: top.appid ? `https://store.steampowered.com/app/${top.appid}/` : null,
        }
      : null,
  };
}
