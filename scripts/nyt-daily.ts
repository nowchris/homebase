/*
  how i'd build this: runs in github actions every night (see
  .github/workflows/nyt.yml), because it needs my NYT-S cookie and that
  cookie should never sit on the public site's worker. it asks the nyt
  games api how today's and yesterday's wordle and mini went for my
  account, and writes the answers as puzzle rows into a .sql file that
  the workflow runs against D1. the solved collector picks them up at
  12:30 am.

  from scratch this is two fetches per game with a cookie header. the
  only trick is that each game has its own puzzle id per date, so it's
  "look up the id for the date, then look up my game for that id".

  run it locally (cookie from your logged-in browser, never committed):
    NYT_S=... node scripts/nyt-daily.ts
*/
import { writeFileSync, mkdirSync } from 'node:fs';

const cookie = process.env.NYT_S;
if (!cookie) {
  console.error('NYT_S is not set');
  process.exit(1);
}

const NYT = 'https://www.nytimes.com';
const headers = { cookie: `NYT-S=${cookie}`, 'user-agent': 'homebase (chris-snow.com)' };

async function getJson<T>(path: string): Promise<T | null> {
  const res = await fetch(`${NYT}${path}`, { headers, signal: AbortSignal.timeout(10_000) });
  // always read the body, even on errors: node's fetch keeps the connection
  // paused until it's read, and an unread one crashes the next request
  const text = await res.text();
  if (res.status === 401 || res.status === 403) throw new Error(`nyt said ${res.status}: the NYT-S cookie has probably expired`);
  if (res.status === 404) return null; // no game for that day
  if (!res.ok) throw new Error(`${path} answered ${res.status}`);
  return JSON.parse(text) as T;
}

// eastern dates: today and yesterday, so a late-night game still lands
const easternDay = (offsetDays: number) =>
  new Date(Date.now() - offsetDays * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

interface Row {
  day: string;
  game: 'wordle' | 'mini';
  solved: boolean;
  score: number | null; // wordle guesses, mini seconds
  detail: Record<string, unknown>;
}

interface WordleGame {
  status: string; // WIN, FAIL or IN_PROGRESS
  currentRowIndex: number; // rows used, so guesses on a win
  hardMode: boolean;
}

async function wordle(day: string): Promise<Row | null> {
  const puzzle = await getJson<{ id: number }>(`/svc/wordle/v2/${day}.json`);
  if (!puzzle) return null;
  const state = await getJson<{
    user_id?: number;
    states: { game_data: WordleGame | { game: WordleGame } }[];
  }>(`/svc/games/state/wordleV2/latests?puzzle_ids=${puzzle.id}`);
  if (!state?.user_id) throw new Error('nyt returned no user: the NYT-S cookie has probably expired');
  // enough to tell which account the cookie belongs to without printing it
  console.log(`wordle ${day} (puzzle ${puzzle.id}): account ending ${String(state.user_id).slice(-4)}, ${state.states.length} saved game(s)`);
  // the game's fields sit right in game_data (older saves nest them one level down)
  const data = state.states[0]?.game_data;
  const game = data && 'game' in data && typeof data.game === 'object' ? data.game : (data as WordleGame | undefined);
  if (!game || game.status === 'IN_PROGRESS') return null; // not played, or not finished
  const won = game.status === 'WIN';
  return { day, game: 'wordle', solved: won, score: won ? game.currentRowIndex : null, detail: { hardMode: game.hardMode } };
}

async function mini(day: string): Promise<Row | null> {
  const puzzle = await getJson<{ id: number }>(`/svc/crosswords/v6/puzzle/mini/${day}.json`);
  if (!puzzle) return null;
  // the mini's saved game lives in the same games-state service as wordle
  const state = await getJson<{
    states: { game_data: { completionFraction?: number; firstSolve?: number | null; firstSolveUsedAid?: boolean; star?: string } }[];
  }>(`/svc/games/state/crossword_mini/latests?puzzle_ids=${puzzle.id}`);
  const game = state?.states[0]?.game_data;
  console.log(`mini ${day} (puzzle ${puzzle.id}): ${game ? 'found a game' : 'no game'}`);
  if (!game) return null; // not played
  // firstSolve is the solve time in seconds, set once the grid is finished
  const solved = game.completionFraction === 1 && typeof game.firstSolve === 'number';
  if (!solved) return null; // started but not finished
  return {
    day,
    game: 'mini',
    solved: true,
    score: game.firstSolve!,
    // "used aid" means a check or reveal; nyt marks those solves with a blue star instead of gold
    detail: { usedAid: game.firstSolveUsedAid ?? false, star: game.star ?? null },
  };
}

const days = [easternDay(0), easternDay(1)];
// one request at a time: four days' worth is quick, and it's gentler on nyt
const rows: Row[] = [];
for (const day of days) {
  for (const look of [wordle, mini]) {
    const row = await look(day);
    if (row) rows.push(row);
  }
}

const now = new Date().toISOString();
const quote = (s: string) => `'${s.replace(/'/g, "''")}'`;
const lines = rows.map(
  (r) =>
    `INSERT INTO puzzles (day, game, solved, score, detail, source, saved_at) VALUES (${quote(r.day)}, ${quote(r.game)}, ${r.solved ? 1 : 0}, ${
      r.score ?? 'NULL'
    }, ${quote(JSON.stringify(r.detail))}, 'nyt', ${quote(now)}) ON CONFLICT (day, game) DO UPDATE SET solved = excluded.solved, score = excluded.score, detail = excluded.detail, saved_at = excluded.saved_at;`
);

mkdirSync('data', { recursive: true });
// an empty file still runs cleanly in wrangler, so a no-game night isn't an error
writeFileSync('data/nyt.sql', lines.join('\n') + '\n');
console.log(`${days.join(' and ')}: ${rows.map((r) => `${r.game} ${r.day} ${r.solved ? 'solved' : 'not solved'}`).join(', ') || 'no finished games'}`);
