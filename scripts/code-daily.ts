/*
  how i'd build this: runs on my laptop, because that's where my repos are
  (most are on bitbucket, so github can't see them). it reads my commits
  from each one, and replaces code_changes with a fresh count of the past
  year, so running it twice or rebasing can't double anything. only days,
  hashes and line counts are uploaded.

  look before uploading (nothing is written):
    node --experimental-strip-types scripts/code-daily.ts --dry-run
  print the launchd job that runs it every night:
    node --experimental-strip-types scripts/code-daily.ts --plist
*/
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { addDays, easternDay } from '../src/lib/months.ts';
import { HISTORY_DAYS, MAX_LINES_PER_FILE, REPOS_DIR, SKIP_FILES } from '../src/stats/changed/knobs.ts';

const project = join(import.meta.dirname, '..');
const dryRun = process.argv.includes('--dry-run');

if (process.argv.includes('--plist')) {
  const log = join(homedir(), 'Library/Logs/homebase-code.log');
  console.log(`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.chris-snow.code</string>
  <key>ProgramArguments</key><array>
    <string>${process.execPath}</string>
    <string>--experimental-strip-types</string>
    <string>${join(project, 'scripts/code-daily.ts')}</string>
  </array>
  <key>WorkingDirectory</key><string>${project}</string>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>${dirname(process.execPath)}:/usr/bin:/bin</string></dict>
  <!-- 9 pm; a laptop that was asleep runs it on waking -->
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>21</integer><key>Minute</key><integer>0</integer></dict>
  <key>StandardOutPath</key><string>${log}</string>
  <key>StandardErrorPath</key><string>${log}</string>
</dict></plist>`);
  process.exit(0);
}

const git = (repo: string, ...args: string[]) => {
  try {
    return execFileSync('git', ['-C', repo, '-c', 'core.quotepath=false', ...args], {
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
};

const folders = (dir: string) => readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => join(dir, e.name));
const root = join(homedir(), REPOS_DIR);
const repos = folders(root)
  .flatMap((dir) => (existsSync(join(dir, '.git')) ? [dir] : folders(dir).filter((sub) => existsSync(join(sub, '.git')))))
  .sort();

const oldest = addDays(easternDay(new Date()), -HISTORY_DAYS);
const seen = new Set<string>(); // commits, so a second clone adds nothing
const rows = new Map<string, number>(); // 'day file' → lines
const audit: { repo: string; path: string; lines: number; day: string }[] = [];

for (const repo of repos) {
  const email = git(repo, 'config', 'user.email');
  if (!email) continue;
  const name = git(repo, 'remote', 'get-url', 'origin') || repo;
  const out = git(repo, 'log', '--exclude=refs/stash', '--all', '--no-merges', '--numstat', '--format=@%H %at',
    `--since=${HISTORY_DAYS + 1} days ago`, '--fixed-strings', `--author=<${email}>`);
  let day = '';
  let skip = true;
  for (const line of out.split('\n')) {
    if (line.startsWith('@')) {
      const [hash, at] = line.slice(1).split(' ');
      day = easternDay(new Date(Number(at) * 1000));
      skip = seen.has(hash) || day < oldest;
      seen.add(hash);
      continue;
    }
    if (skip || !line) continue;
    const [added, removed, ...rest] = line.split('\t');
    // a rename reads "old => new" or "dir/{old => new}": count it as the new one
    const path = rest.join('\t').replace(/\{[^{}]* => ([^{}]*)\}/, '$1').replace(/^.* => /, '').replace('//', '/');
    const lines = Number(added) + Number(removed);
    // binary files show "-" and come out as NaN
    if (!Number.isFinite(lines) || lines > MAX_LINES_PER_FILE || SKIP_FILES.test(path)) continue;
    const file = createHash('sha256').update(`${name}:${path}`).digest('hex').slice(0, 16);
    rows.set(`${day} ${file}`, (rows.get(`${day} ${file}`) ?? 0) + lines);
    audit.push({ repo: repo.slice(root.length + 1), path, lines, day });
  }
}

// what the home page will say, repo by repo
const recent = audit.filter((a) => a.day > addDays(easternDay(new Date()), -60));
const total = (list: typeof audit) => ({
  files: new Set(list.map((a) => `${a.repo}:${a.path}`)).size,
  lines: list.reduce((sum, a) => sum + a.lines, 0),
});
console.log(`${new Date().toISOString()} · ${repos.length} repos · last 60 days:`, total(recent));

if (dryRun) {
  console.table(Object.fromEntries([...new Set(recent.map((a) => a.repo))].map((r) => [r, total(recent.filter((a) => a.repo === r))])));
  console.log('biggest single changes (add to SKIP_FILES if they aren’t your code):');
  for (const a of [...recent].sort((x, y) => y.lines - x.lines).slice(0, 10)) console.log(`  ${a.lines}\t${a.repo}/${a.path}`);
  process.exit(0);
}

// an empty result means something's wrong (moved folder, no permission): keep what's there
if (!rows.size) throw new Error(`found no commits under ${root}; nothing uploaded`);

const now = new Date().toISOString();
const values = [...rows].map(([key, lines]) => {
  const [day, file] = key.split(' ');
  return `('${day}', '${file}', ${lines}, '${now}')`;
});
const sql = ['DELETE FROM code_changes;'];
for (let i = 0; i < values.length; i += 200) {
  sql.push(`INSERT INTO code_changes (day, file, lines, saved_at) VALUES ${values.slice(i, i + 200).join(', ')};`);
}
// the logbook line /status reads
sql.push(`INSERT INTO sync_runs (collector, started_at, finished_at, ok, items) VALUES ('code', '${now}', '${now}', 1, ${values.length});`);

mkdirSync(join(project, 'data'), { recursive: true });
writeFileSync(join(project, 'data/code.sql'), sql.join('\n') + '\n');
execFileSync(process.execPath, [join(project, 'node_modules/wrangler/bin/wrangler.js'), 'd1', 'execute', 'homebase', '--remote', '--yes', '--file', 'data/code.sql'], {
  cwd: project,
  stdio: 'inherit',
});
