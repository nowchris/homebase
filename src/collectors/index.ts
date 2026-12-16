/*
  how i'd build this: cloudflare's free plan gives five cron triggers for
  the whole account, so homebase uses one that fires every minute. each
  collector says when it wants to run (`due`), and this file asks each one
  on every tick and runs the ones that say yes, writing a line in
  sync_runs either way so a broken collector shows up instead of going
  quiet.

  from scratch on a server you'd write a crontab line per job. this is the
  same table of "what runs when", kept in code so it deploys with the site.

  adding a collector: write src/stats/<stat>/collector.ts exporting a
  `Collector`, then add it to the list below.
*/
import { listened } from '../stats/listened/collector';
import { watched } from '../stats/watched/collector';
import { played } from '../stats/played/collector';
import { wished } from '../stats/wished/collector';
import { saved } from '../stats/saved/collector';
import { solved } from '../stats/solved/collector';
import { syncCommands, syncChangedCommands } from '../discord/sync';
import { sessions } from '../stats/played/sessions';
import { wrap } from '../wrap/collector';
import { ranks } from '../rank/collector';
import { codeCheck } from '../stats/changed/stale';

export interface Collector {
  name: string;
  // quiet collectors run often; the logbook only gets their runs that
  // stored something or failed, so sync_runs isn't 720 rows a day of nothing
  quiet?: boolean;
  due(now: Date): boolean;
  // returns how many items it stored, for the logbook
  run(env: Env, now: Date): Promise<number>;
}

// syncCommands isn't a stat: it sends the discord bot's command list (see src/discord),
// nightly and within five minutes of a change.
// sessions is the every-other-minute game check (see src/stats/played/sessions.ts).
// krillion and coffee come in through slash commands, so they need no schedule.
// wrap drafts the weekly intro sentence on sunday nights (see src/wrap)
// codeCheck warns when my laptop's code job goes quiet (see src/stats/changed)
// ranks works out the past totals the home page's bars rank against (see src/rank)
const collectors: Collector[] = [listened, watched, played, solved, saved, wished, syncCommands, sessions, syncChangedCommands, wrap, ranks, codeCheck];

/*
  a test run: set this to a minute a few minutes from now (UTC, ISO
  format), push, and at that minute every collector runs once, whatever
  its schedule says. afterwards check sync_runs. a time in the past does
  nothing, so it's safe to leave set.
*/
const RUN_ALL_AT = '2026-12-05T03:20Z';

const isTestMinute = (now: Date) => now.toISOString().slice(0, 16) === RUN_ALL_AT.slice(0, 16);

export async function runDue(env: Env, now: Date) {
  const test = isTestMinute(now);
  for (const collector of collectors.filter((c) => test || c.due(now))) {
    if (collector.quiet && !test) {
      await runQuietly(env, collector, now);
      continue;
    }
    const started = new Date().toISOString();
    const log = await env.DB.prepare('INSERT INTO sync_runs (collector, started_at) VALUES (?, ?) RETURNING id')
      .bind(collector.name, started)
      .first<{ id: number }>();

    try {
      const items = await collector.run(env, now);
      await env.DB.prepare('UPDATE sync_runs SET finished_at = ?, ok = 1, items = ? WHERE id = ?')
        .bind(new Date().toISOString(), items, log?.id)
        .run();
    } catch (error) {
      // one failing collector shouldn't stop the others
      await env.DB.prepare('UPDATE sync_runs SET finished_at = ?, error = ? WHERE id = ?')
        .bind(new Date().toISOString(), String(error).slice(0, 500), log?.id)
        .run();
    }
  }
}

// a quiet collector writes one finished row to the logbook, and only when it did something
async function runQuietly(env: Env, collector: Collector, now: Date) {
  const started = new Date().toISOString();
  let items = 0;
  let error: string | null = null;
  try {
    items = await collector.run(env, now);
  } catch (e) {
    error = String(e).slice(0, 500);
  }
  if (!items && !error) return;
  await env.DB.prepare('INSERT INTO sync_runs (collector, started_at, finished_at, ok, items, error) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(collector.name, started, new Date().toISOString(), error ? 0 : 1, items, error)
    .run();
}
