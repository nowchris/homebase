/*
  how i'd build this: the nightly collector only looks at this month (and
  last month on the 1st). the monthly summaries (and the highlights that
  come from them) need every month before that too, and that's too many stats.fm calls for one worker run,
  so this fills them in once from my laptop.

  it walks month by month from 2010 to now, asking stats.fm the same two
  questions the collector asks (it imports the same fetch and compute
  code), skips the empty months before my history starts, and writes one
  .sql file for wrangler to run. one request at a time, with a short
  pause, to be polite to stats.fm.

  run it:
    node scripts/backfill-listened.ts
    npx wrangler d1 execute homebase --remote --file data/listened.sql

  safe to run again: every row is an insert-or-update.
*/
import { mkdirSync, writeFileSync } from 'node:fs';
import { fetchMonthStreams, fetchTopTrack } from '../src/stats/listened/fetch.ts';
import { summarize } from '../src/stats/listened/compute.ts';
import { monthKey, type MonthKey } from '../src/lib/months.ts';

const FIRST = '2010-01';
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const next = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
};

const quote = (v: string | number | null) => (v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${v.replace(/'/g, "''")}'`);
const now = new Date().toISOString();
const lines: string[] = [];
let started = false;

for (let m = FIRST, last = monthKey(new Date()); m <= last; m = next(m)) {
  const month = m as MonthKey;
  const streams = await fetchMonthStreams(month);
  if (!streams && !started) continue; // before my history begins
  started = true;

  const top = streams ? await fetchTopTrack(month) : null;
  const s = summarize(streams, top);
  console.log(`${month}: ${streams} streams${top ? `, top: ${top.name} (${top.plays})` : ''}`);

  lines.push(
    `INSERT INTO music_months (month, streams, top_track, fetched_at) VALUES (${quote(month)}, ${streams}, ${quote(top ? JSON.stringify(top) : null)}, ${quote(now)}) ON CONFLICT (month) DO UPDATE SET streams = excluded.streams, top_track = excluded.top_track, fetched_at = excluded.fetched_at;`,
    `INSERT INTO monthly_summaries (month, stat, value, status, note, highlight, updated_at) VALUES (${quote(month)}, 'listened', ${s.value}, ${quote(s.status)}, ${quote(s.note)}, ${quote(s.highlight ? JSON.stringify(s.highlight) : null)}, ${quote(now)}) ON CONFLICT (month, stat) DO UPDATE SET value = excluded.value, status = excluded.status, note = excluded.note, highlight = excluded.highlight, updated_at = excluded.updated_at;`
  );
  await pause(250);
}

mkdirSync('data', { recursive: true });
writeFileSync('data/listened.sql', lines.join('\n') + '\n');
console.log(`${lines.length / 2} months -> data/listened.sql`);
console.log('next: npx wrangler d1 execute homebase --remote --file data/listened.sql');
