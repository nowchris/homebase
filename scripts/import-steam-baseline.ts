/*
  how i'd build this: the first steam snapshot was saved by hand on dec 2
  (GetOwnedGames, before the collector existed). this turns that json into
  sql so it becomes the starting point for december's hours.

  run it:
    node scripts/import-steam-baseline.ts data/steam-baseline-2026-12-02.json 2026-12-02
    npx wrangler d1 execute homebase --remote --file data/steam-baseline.sql
*/
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const [file, day] = process.argv.slice(2);
if (!file || !/^\d{4}-\d{2}-\d{2}$/.test(day ?? '')) {
  console.error('usage: node scripts/import-steam-baseline.ts <GetOwnedGames json> <YYYY-MM-DD>');
  process.exit(1);
}

const { response } = JSON.parse(readFileSync(file, 'utf8')) as {
  response: { games: { appid: number; name: string; playtime_forever: number }[] };
};
const quote = (s: string) => `'${s.replace(/'/g, "''")}'`;
const lines = response.games.map(
  (g) => `INSERT OR IGNORE INTO steam_snapshots (day, appid, name, minutes) VALUES (${quote(day)}, ${g.appid}, ${quote(g.name)}, ${g.playtime_forever});`
);

mkdirSync('data', { recursive: true });
writeFileSync('data/steam-baseline.sql', lines.join('\n') + '\n');
console.log(`${lines.length} games on ${day} -> data/steam-baseline.sql`);
