/*
  how i'd build this: krillion keeps my history behind its progress api
  (GET /api/account/progress?after=, bearer token, paged by `next`). the
  monthly chrome task saves that json; this turns the daily games into
  puzzle rows. the solved collector notices them within the hour and
  redoes those months' summaries.

  run it:
    node scripts/import-krillion.ts data/krillion-history.json
    npx wrangler d1 execute homebase --remote --file data/krillion.sql

  the token itself never touches this script or the repo.
*/
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('usage: node scripts/import-krillion.ts <progress json>');
  process.exit(1);
}

interface KrillionRecord {
  kind: string; // daily, or practice and the like
  scope: string; // the daily's date
  score: number;
  tiers: string[];
}

const { records } = JSON.parse(readFileSync(file, 'utf8')) as { records: KrillionRecord[] };
const now = new Date().toISOString();
const quote = (s: string) => `'${s.replace(/'/g, "''")}'`;

const dailies = records.filter((r) => r.kind === 'daily' && /^\d{4}-\d{2}-\d{2}$/.test(r.scope));
const lines = dailies.map(
  (r) =>
    `INSERT INTO puzzles (day, game, solved, score, detail, source, saved_at) VALUES (${quote(r.scope)}, 'krillion', 1, ${r.score}, ${quote(
      JSON.stringify({ tiers: r.tiers })
    )}, 'krillion-api', ${quote(now)}) ON CONFLICT (day, game) DO UPDATE SET score = excluded.score, detail = excluded.detail, saved_at = excluded.saved_at;`
);

mkdirSync('data', { recursive: true });
writeFileSync('data/krillion.sql', lines.join('\n') + '\n');
console.log(`${dailies.length} daily games -> data/krillion.sql`);
