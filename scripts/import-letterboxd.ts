/*
  how i'd build this: a one-time import of the letterboxd export, run on
  my laptop rather than the worker (a worker run gets 10 ms of cpu, far
  too little for ten years of diary). it reads diary.csv and reviews.csv,
  joins each review onto its diary entry, works out every month's summary
  with the same summarize function the collector uses, and writes one
  .sql file that wrangler runs against D1.

  run it:
    node scripts/import-letterboxd.ts ~/Downloads/letterboxd-export
    npx wrangler d1 execute homebase --remote --file data/letterboxd.sql

  safe to run twice: viewings already saved are left alone, and summaries
  are overwritten with the same numbers. data/ is gitignored, so the
  export never ends up in the public repo.
*/
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { summarizeWatched, type Watch } from '../src/stats/watched/summarize.ts';
import { monthKey } from '../src/lib/months.ts';

const folder = process.argv[2];
if (!folder) {
  console.error('usage: node scripts/import-letterboxd.ts <unzipped export folder>');
  process.exit(1);
}

// csv with quoted fields that can hold commas, quotes ("") and newlines
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows.filter((r) => r.some(Boolean));
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
}

const read = (file: string) => parseCsv(readFileSync(join(folder, file), 'utf8'));
const key = (r: Record<string, string>) => `${r['Watched Date']}|${r.Name}|${r.Year}`;

const reviews = new Map(read('reviews.csv').map((r) => [key(r), r.Review]));
const watches: Watch[] = read('diary.csv').map((r) => ({
  watched_date: r['Watched Date'],
  title: r.Name,
  year: r.Year ? Number(r.Year) : null,
  rating: r.Rating ? Number(r.Rating) : null,
  rewatch: r.Rewatch === 'Yes' ? 1 : 0,
  review: reviews.get(key(r)) || null,
  poster: null, // the export has no posters; the feed fills them in for recent films
  link: r['Letterboxd URI'] || null,
}));

// every month from the first entry to now, so quiet months say 0 instead of nothing
const months: string[] = [];
const first = watches.map((w) => w.watched_date).sort()[0].slice(0, 7);
for (let m = first, last = monthKey(new Date()); m <= last; ) {
  months.push(m);
  const [y, mo] = m.split('-').map(Number);
  m = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
}

const sql = (v: string | number | null) => (v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${v.replace(/'/g, "''")}'`);
const now = new Date().toISOString();

const lines = [
  ...watches.map(
    (w) =>
      `INSERT OR IGNORE INTO film_watches (watched_date, title, year, rating, rewatch, review, poster, link, tmdb_id, source) VALUES (${[
        w.watched_date, w.title, w.year, w.rating, w.rewatch, w.review, null, w.link, null,
      ].map(sql).join(', ')}, 'export');`
  ),
  ...months.map((month) => {
    const s = summarizeWatched(watches.filter((w) => w.watched_date.startsWith(month)));
    return `INSERT INTO monthly_summaries (month, stat, value, status, note, highlight, updated_at) VALUES (${[
      month, 'watched', s.value, s.status, s.note, s.highlight ? JSON.stringify(s.highlight) : null, now,
    ].map(sql).join(', ')}) ON CONFLICT (month, stat) DO UPDATE SET value = excluded.value, status = excluded.status, note = excluded.note, highlight = excluded.highlight, updated_at = excluded.updated_at;`;
  }),
];

mkdirSync('data', { recursive: true });
writeFileSync('data/letterboxd.sql', lines.join('\n') + '\n');
console.log(`${watches.length} viewings, ${months.length} months -> data/letterboxd.sql`);
console.log('next: npx wrangler d1 execute homebase --remote --file data/letterboxd.sql');
