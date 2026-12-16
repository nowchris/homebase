/*
  how i'd build this: the nightly rank job fills in past song totals a few
  at a time, so a new or emptied history takes most of a week. this does
  the whole year in one go from my laptop and replaces only the songs in
  rank_history. run it after deploying, so the job agrees on which days it
  wants.

  look first (nothing is written):
    node --experimental-strip-types scripts/backfill-ranks.ts --dry-run
*/
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { addDays, easternDay, startOfDay } from '../src/lib/months.ts';
import { HISTORY_KEY, targetDays } from '../src/lib/rank.ts';
import { countStreams } from '../src/lib/statsfm.ts';

const WINDOW_DAYS = 60; // matches src/lib/window.ts
const project = join(import.meta.dirname, '..');

const totals: Record<string, number> = {};
const days = targetDays(easternDay(new Date()));
// one at a time, to go easy on stats.fm
for (const [i, day] of days.entries()) {
  totals[day] = await countStreams(startOfDay(addDays(day, -(WINDOW_DAYS - 1))).getTime(), startOfDay(addDays(day, 1)).getTime());
  if ((i + 1) % 10 === 0 || i + 1 === days.length) console.log(`${i + 1} of ${days.length}`);
}

const values = Object.values(totals);
const average = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
console.log(`${values.length} stretches: lowest ${Math.min(...values)}, average ${average}, highest ${Math.max(...values)}`);
if (process.argv.includes('--dry-run')) process.exit(0);

const now = new Date().toISOString();
const listened = JSON.stringify(totals);
mkdirSync(join(project, 'data'), { recursive: true });
writeFileSync(
  join(project, 'data/ranks.sql'),
  `INSERT INTO app_state (key, value, updated_at) VALUES ('${HISTORY_KEY}', '{"listened":${listened}}', '${now}')
ON CONFLICT (key) DO UPDATE SET value = json_set(app_state.value, '$.listened', json('${listened}')), updated_at = excluded.updated_at;\n`
);
execFileSync(process.execPath, [join(project, 'node_modules/wrangler/bin/wrangler.js'), 'd1', 'execute', 'homebase', '--remote', '--yes', '--file', 'data/ranks.sql'], {
  cwd: project,
  stdio: 'inherit',
});
