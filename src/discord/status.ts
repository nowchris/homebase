/*
  how i'd build this: /status answers "is everything still collecting?"
  without opening the cloudflare dashboard. it reads the logbook
  (sync_runs) and lists each job's newest run: when, whether it worked,
  and how many items it stored. a job that failed shows its error.

  from scratch it's one sql query and some string formatting.
*/
import type { Command } from './command';
import { STATUS_COLLECTORS } from './knobs';
import { isStale } from '../stats/changed/stale';

interface Run {
  collector: string;
  started_at: string;
  ok: number;
  items: number;
  error: string | null;
}

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

export const status: Command = {
  definition: { name: 'status', description: 'When each collector last ran, and whether it worked' },

  async run(env) {
    // the newest row per collector
    const { results } = await env.DB.prepare(
      `SELECT collector, started_at, ok, items, error FROM sync_runs r
       WHERE id = (SELECT MAX(id) FROM sync_runs WHERE collector = r.collector)`
    ).all<Run>();

    const byName = new Map(results.map((r) => [r.collector, r]));
    const lines = STATUS_COLLECTORS.map((name) => {
      const run = byName.get(name);
      if (!run) return `⚪ **${name}**: hasn't run yet`;
      // the laptop job can't report that it stopped, so its age has to
      if (name === 'code' && isStale(run.started_at, new Date())) return `🟡 **${name}**: nothing since ${when(run.started_at)}`;
      if (run.ok) return `🟢 **${name}**: ${when(run.started_at)}, ${run.items} items`;
      return `🔴 **${name}**: ${when(run.started_at)}, failed: ${(run.error ?? 'no error saved').slice(0, 160)}`;
    });
    return lines.join('\n');
  },
};
