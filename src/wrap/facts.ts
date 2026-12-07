/*
  how i'd build this: everything the wrap is allowed to say, gathered
  into one object before haiku sees anything. the model only rewords
  these facts; it never looks anything up, and its sentence is checked
  against this object afterwards (src/wrap/check.ts).

  numbers are formatted here ("6 hours", "0:58"), not by the model, so a
  number in the sentence can be checked by finding it in these facts.

  genres are here too, so the wrap can say what the week *felt* like
  ("my music mood was hyperpop", "hours of survival horror"): stats.fm
  lists each artist's genres, totalled across my top artists by plays,
  and steamspy lists each steam game's community tags.

  a week runs monday 12 am to sunday night, eastern. "last week" is the
  same span before it, for "my most since…"-style comparisons.

  from scratch: a handful of queries and some formatting, the same ones
  the 60-day rows use, narrowed to seven days.
*/
import { addDays, easternDay, startOfDay } from '../lib/months';
import { mergeGames, type Snapshot } from '../stats/played/summarize';
import { sessionMinutesBetween } from '../stats/played/collector';
import { STATSFM_API, STATSFM_USER } from '../stats/listened/knobs';

export interface WeekFacts {
  week: string; // "Nov 30 – Dec 6"
  listening: {
    songs_played: number | null;
    songs_played_last_week: number | null;
    top_songs: { title: string; artist: string; plays: number }[];
    top_artists: { name: string; plays: number; genres: string[] }[];
    top_genres: string[]; // most-played first
  };
  films: { title: string; stars: number | null; rewatch: boolean }[];
  games: {
    hours: string;
    hours_last_week: string;
    games: { name: string; time: string; tags: string[] }[];
    longest_session: { game: string; time: string } | null;
  };
  puzzles: {
    wordle: { days: number; average_guesses: string | null; best: string | null; missed: number };
    mini: { days: number; best_time: string | null };
    krillion: { days: number; best_score: number | null };
  };
  videos_saved: { count: number; channels: string[] };
  wishlist_added: string[];
  coffee: { bean: string; roaster: string | null; notes: string | null } | null;
}

// monday 12 am eastern of the week `now` falls in
export function weekStart(now: Date): string {
  const today = easternDay(now);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 = sunday
  return addDays(today, -((weekday + 6) % 7));
}

const short = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

// 47 → "47 min", 190 → "3 hr 10 min"
const duration = (minutes: number) => {
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  return h ? `${h} hr${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
};
const hours = (minutes: number) => {
  const h = Math.round(minutes / 6) / 10; // one decimal
  return `${h} ${h === 1 ? 'hour' : 'hours'}`;
};
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

async function statsfm<T>(path: string): Promise<T> {
  const res = await fetch(`${STATSFM_API}/users/${STATSFM_USER}${path}`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`stats.fm ${path.split('?')[0]} answered ${res.status}`);
  return res.json() as Promise<T>;
}

async function listening(start: Date, end: Date, lastStart: Date) {
  const range = (a: Date, b: Date) => `after=${a.getTime()}&before=${b.getTime()}`;
  const [count, last, songs, artists] = await Promise.all([
    statsfm<{ items: { count: number } }>(`/streams/stats?${range(start, end)}`).then((r) => r.items.count).catch(() => null),
    statsfm<{ items: { count: number } }>(`/streams/stats?${range(lastStart, start)}`).then((r) => r.items.count).catch(() => null),
    statsfm<{ items: { streams: number; track: { name: string; artists: { name: string }[] } }[] }>(`/top/tracks?${range(start, end)}&limit=3`)
      .then((r) => r.items.map((i) => ({ title: i.track.name, artist: i.track.artists[0]?.name ?? '', plays: i.streams })))
      .catch(() => []),
    statsfm<{ items: { streams: number; artist: { name: string; genres?: string[] } }[] }>(`/top/artists?${range(start, end)}&limit=10`)
      .then((r) => r.items.map((i) => ({ name: i.artist.name, plays: i.streams, genres: i.artist.genres ?? [] })))
      .catch(() => []),
  ]);

  // each artist's plays count toward each of their genres
  const weight = new Map<string, number>();
  for (const a of artists) for (const g of a.genres) weight.set(g, (weight.get(g) ?? 0) + a.plays);
  const top_genres = [...weight].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([g]) => g);

  return {
    songs_played: count,
    songs_played_last_week: last,
    top_songs: songs,
    top_artists: artists.slice(0, 3).map((a) => ({ ...a, genres: a.genres.slice(0, 3) })),
    top_genres,
  };
}

// a game seen only on discord has no steam id, so look it up by name in
// steam's store search (null when nothing matches closely enough)
async function findAppid(name: string): Promise<number | null> {
  try {
    const res = await fetch(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(name)}&cc=us&l=en`, {
      signal: AbortSignal.timeout(5000),
    });
    const body = (await res.json()) as { items?: { id: number; name: string }[] };
    const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    return body.items?.find((i) => plain(i.name) === plain(name))?.id ?? null;
  } catch {
    return null;
  }
}

// a game's top community tags ("Horror", "Survival Horror", "PvP"), from
// steamspy. games that aren't on steam (league, tft) get none
async function gameTags(game: { name: string; appid: number | null }): Promise<string[]> {
  const appid = game.appid ?? (await findAppid(game.name));
  if (!appid) return [];
  try {
    const res = await fetch(`https://steamspy.com/api.php?request=appdetails&appid=${appid}`, { signal: AbortSignal.timeout(5000) });
    const body = (await res.json()) as { tags?: Record<string, number> | unknown[] };
    if (!body.tags || Array.isArray(body.tags)) return [];
    return Object.entries(body.tags)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([tag]) => tag);
  } catch {
    return [];
  }
}

async function playedMinutes(db: D1Database, startDay: string, endDay: string, start: Date, end: Date) {
  const snap = async (sql: string) => {
    const row = await db.prepare(sql).bind(startDay, endDay).first<{ day: string | null }>();
    if (!row?.day) return [] as Snapshot[];
    return (await db.prepare('SELECT * FROM steam_snapshots WHERE day = ?').bind(row.day).all<Snapshot>()).results;
  };
  const [first, last, sessions] = await Promise.all([
    snap('SELECT MIN(day) AS day FROM steam_snapshots WHERE day >= ? AND day <= ?'),
    snap('SELECT MAX(day) AS day FROM steam_snapshots WHERE day >= ? AND day <= ?'),
    sessionMinutesBetween(db, start, end).catch(() => []),
  ]);
  return mergeGames(first, last, sessions);
}

export async function gatherWeek(env: Env, now: Date): Promise<{ monday: string; facts: WeekFacts }> {
  const db = env.DB;
  const monday = weekStart(now);
  const start = startOfDay(monday);
  const lastStart = startOfDay(addDays(monday, -7));
  const today = easternDay(now);
  // steam snapshots land just after midnight, so a day's play shows in the next day's
  const nextDay = addDays(today, 1);

  const [music, films, thisWeek, lastWeek, longest, puzzles, videos, wishes, brew] = await Promise.all([
    listening(start, now, lastStart),
    db
      .prepare('SELECT title, rating, rewatch FROM film_watches WHERE watched_date >= ? AND watched_date <= ? ORDER BY watched_date')
      .bind(monday, today)
      .all<{ title: string; rating: number | null; rewatch: number }>(),
    playedMinutes(db, monday, nextDay, start, now),
    playedMinutes(db, addDays(monday, -7), monday, lastStart, start),
    db
      .prepare(
        `SELECT game, started_at, COALESCE(ended_at, last_seen_at) AS ended_at FROM play_sessions
         WHERE started_at >= ? ORDER BY (julianday(COALESCE(ended_at, last_seen_at)) - julianday(started_at)) DESC LIMIT 1`
      )
      .bind(start.toISOString())
      .first<{ game: string; started_at: string; ended_at: string }>()
      .catch(() => null),
    db
      .prepare('SELECT game, solved, score FROM puzzles WHERE day >= ? AND day <= ?')
      .bind(monday, today)
      .all<{ game: string; solved: number; score: number | null }>(),
    db
      .prepare('SELECT channel FROM saved_videos WHERE added_at >= ?')
      .bind(start.toISOString())
      .all<{ channel: string | null }>(),
    db
      .prepare('SELECT name FROM steam_wishlist WHERE added_at >= ? AND name IS NOT NULL')
      .bind(start.toISOString())
      .all<{ name: string }>(),
    db
      .prepare('SELECT bean, roaster, notes FROM brews ORDER BY id DESC LIMIT 1')
      .first<{ bean: string; roaster: string | null; notes: string | null }>()
      .catch(() => null),
  ]);

  const total = (games: { minutes: number }[]) => games.reduce((sum, g) => sum + g.minutes, 0);
  const topGames = thisWeek.slice(0, 4);
  const tags = await Promise.all(topGames.map(gameTags));
  const of = (game: string) => puzzles.results.filter((p) => p.game === game);
  const wordle = of('wordle');
  const solvedWordles = wordle.filter((w) => w.solved && w.score);
  const minis = of('mini').filter((m) => m.score != null);
  const krillions = of('krillion').filter((k) => k.score != null);
  const channels = [...new Set(videos.results.map((v) => v.channel).filter(Boolean) as string[])];

  return {
    monday,
    facts: {
      week: `${short(monday)} – ${short(today)}`,
      listening: music,
      films: films.results.map((f) => ({ title: f.title, stars: f.rating, rewatch: Boolean(f.rewatch) })),
      games: {
        hours: hours(total(thisWeek)),
        hours_last_week: hours(total(lastWeek)),
        games: topGames.map((g, i) => ({ name: g.name, time: duration(g.minutes), tags: tags[i] })),
        longest_session: longest
          ? { game: longest.game, time: duration((Date.parse(longest.ended_at) - Date.parse(longest.started_at)) / 60_000) }
          : null,
      },
      puzzles: {
        wordle: {
          days: wordle.length,
          average_guesses: solvedWordles.length
            ? (solvedWordles.reduce((s, w) => s + w.score!, 0) / solvedWordles.length).toFixed(1)
            : null,
          best: solvedWordles.length ? `${Math.min(...solvedWordles.map((w) => w.score!))}/6` : null,
          missed: wordle.length - solvedWordles.length,
        },
        mini: { days: minis.length, best_time: minis.length ? clock(Math.min(...minis.map((m) => m.score!))) : null },
        krillion: { days: krillions.length, best_score: krillions.length ? Math.max(...krillions.map((k) => k.score!)) : null },
      },
      videos_saved: { count: videos.results.length, channels: channels.slice(0, 5) },
      wishlist_added: wishes.results.map((w) => w.name).slice(0, 5),
      coffee: brew,
    },
  };
}
