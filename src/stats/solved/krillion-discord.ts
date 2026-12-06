/*
  how i'd build this: after a krillion i hit "copy results" and paste it
  into #solved. every two hours the worker reads whatever's new there
  (src/discord/channel.ts), saves each of my shares as that day's
  krillion, and reacts ✅ so i can see it landed.
*/
import type { Collector } from '../../collectors';
import { readNewMessages } from '../../discord/channel';
import { easternDay } from '../../lib/months';
import { solved } from './collector';
import { readKrillionShare } from './krillion-share';
import { READ_EVERY_HOURS, SOLVED_CHANNEL_ID } from './knobs';

export const krillionDiscord: Collector = {
  name: 'krillion',
  quiet: true, // twelve runs a day, most of them reading nothing
  due: (now) => now.getUTCHours() % READ_EVERY_HOURS === 0 && now.getUTCMinutes() === 10,

  async run(env, now) {
    const inbox = await readNewMessages(env, SOLVED_CHANNEL_ID, 'solved_channel_last_read');
    let saved = 0;

    for (const message of inbox.mine) {
      const share = readKrillionShare(message.content, easternDay(new Date(message.timestamp)));
      if (!share) continue;

      // a re-paste of the same day replaces it (the latest paste wins)
      await env.DB.prepare(
        `INSERT INTO puzzles (day, game, solved, score, detail, source, saved_at)
         VALUES (?, 'krillion', 1, ?, ?, 'discord', ?)
         ON CONFLICT (day, game) DO UPDATE SET
           solved = 1, score = excluded.score, detail = excluded.detail,
           source = excluded.source, saved_at = excluded.saved_at`
      )
        .bind(share.day, share.score, JSON.stringify({ number: share.number, grid: share.grid }), now.toISOString())
        .run();
      saved++;
      await inbox.react(message);
    }

    await inbox.done(now);
    // redo the month's solved summary now rather than waiting for tonight
    if (saved) await solved.run(env, now);
    return saved;
  },
};
