/*
  how i'd build this: steam only knows lifetime totals, so a month's hours
  are "totals at the end of the month minus totals at the start". the
  start is the snapshot taken just after midnight on the 1st; the end is
  the one taken on the 1st of the next month, or the newest one if the
  month is still going.

  if the first snapshot of a month isn't from the 1st (december 2026,
  when collection started on the 2nd), the hours before it are missing,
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

// topAppid comes back too, so the collector can look up that one game's real banner
export function summarizePlayed(month: string, start: Snapshot[], end: Snapshot[]): (Summary & { topAppid: number | null }) | null {
  if (!start.length || !end.length) return null;

  const before = new Map(start.map((s) => [s.appid, s.minutes]));
  // a game bought mid-month starts from 0
  const played = end
    .map((s) => ({ ...s, delta: s.minutes - (before.get(s.appid) ?? 0) }))
    .filter((s) => s.delta > 0)
    .sort((a, b) => b.delta - a.delta);

  const minutes = played.reduce((sum, s) => sum + s.delta, 0);
  const top = played[0];

  return {
    topAppid: top?.appid ?? null,
    value: Math.round(minutes / 60),
    status: start[0].day === `${month}-01` ? 'ready' : 'approx',
    note: null,
    highlight: top
      ? {
          kicker: 'Most played game',
          title: top.name,
          sub: `${Math.max(1, Math.round(top.delta / 60))} of ${Math.max(1, Math.round(minutes / 60))} hours`,
          meta: played.length > 1 ? `${played.length} games this month` : 'Steam',
          image: headerImage(top.appid),
          url: `https://store.steampowered.com/app/${top.appid}/`,
        }
      : null,
  };
}
