/*
  how i'd build this: the changed stat is filled by my laptop, which the
  worker can't see or restart. so once a day it looks at when the job last
  saved, and says so in discord if that was too long ago. without this a
  stopped job would just look like a quiet few weeks.
*/
import type { Collector } from '../../collectors';
import { dailyAt } from '../../collectors/schedule';
import { postToChannel } from '../../discord/post';
import { shortDate } from '../../lib/format';
import { CHECK_HOUR, CHECK_MINUTE, STALE_CHANNEL_ID, STALE_DAYS } from './knobs';

export const isStale = (savedAt: string, now: Date) => now.getTime() - Date.parse(savedAt) > STALE_DAYS * 86_400_000;

export const codeCheck: Collector = {
  name: 'code-check',
  quiet: true,
  due: dailyAt(CHECK_HOUR, CHECK_MINUTE),
  async run(env, now) {
    const row = await env.DB.prepare('SELECT MAX(saved_at) AS saved FROM code_changes').first<{ saved: string | null }>();
    // never run yet: nothing to nag about
    if (!row?.saved || !isStale(row.saved, now)) return 0;
    await postToChannel(env, STALE_CHANNEL_ID, `⚠️ The code stat hasn’t updated since ${shortDate(row.saved)}. Check the laptop job.`);
    return 1;
  },
};
