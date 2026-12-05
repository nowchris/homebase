/*
  how i'd build this: github runs the nyt job whenever it gets around to
  it (one night it started nine hours late), so the worker's 12:30 am
  puzzles count can't count on the job having landed. instead the job
  finishes the job: right after saving puzzles, this redoes the solved
  summary for any month with puzzles newer than its summary, using the
  same summarize code the worker uses, and writes the sql to
  data/solved.sql for the workflow to run. the worker's nightly count
  stays as a backup and finds nothing left to do.

  run with node (22.18+ reads typescript directly); it talks to d1 through
  wrangler, so it needs CLOUDFLARE_API_TOKEN like the save step.
*/
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { summarizeSolved, type Puzzle } from '../src/stats/solved/summarize.ts';

// one query against the live database, through wrangler
function d1<T>(sql: string): T[] {
  const out = execFileSync('npx', ['wrangler', 'd1', 'execute', 'homebase', '--remote', '--json', '--command', sql], {
    encoding: 'utf8',
  });
  return (JSON.parse(out) as { results: T[] }[])[0].results;
}

// same "which months are out of date" question as src/stats/solved/collector.ts
const stale = d1<{ month: string }>(
  `SELECT DISTINCT substr(p.day, 1, 7) AS month FROM puzzles p
   LEFT JOIN monthly_summaries s ON s.stat = 'solved' AND s.month = substr(p.day, 1, 7)
   WHERE s.updated_at IS NULL OR p.saved_at > s.updated_at`
);

const quote = (s: string | null) => (s === null ? 'NULL' : `'${s.replace(/'/g, "''")}'`);
const now = new Date().toISOString();

// the same row src/collectors/summary.ts writes
const lines = stale.map(({ month }) => {
  const puzzles = d1<Puzzle>(`SELECT day, game, solved, score FROM puzzles WHERE substr(day, 1, 7) = ${quote(month)}`);
  const s = summarizeSolved(month, puzzles);
  console.log(`solved ${month}: ${s.value}`);
  return `INSERT INTO monthly_summaries (month, stat, value, status, note, highlight, updated_at) VALUES (${quote(month)}, 'solved', ${s.value}, ${quote(
    s.status
  )}, ${quote(s.note)}, ${quote(s.highlight ? JSON.stringify(s.highlight) : null)}, ${quote(now)}) ON CONFLICT (month, stat) DO UPDATE SET value = excluded.value, status = excluded.status, note = excluded.note, highlight = excluded.highlight, updated_at = excluded.updated_at;`;
});

mkdirSync('data', { recursive: true });
writeFileSync('data/solved.sql', lines.join('\n') + '\n');
if (!lines.length) console.log('solved: already up to date');
