/*
  how i'd build this: after a krillion i hit "copy results", type
  /krillion in #solved and paste into the box. discord sends it straight
  here, so it's saved the moment i hit enter: nothing polls the channel.
  the reply posts in the channel with a ✅, which doubles as the log.

  a second /krillion for the same day replaces it (the latest wins).
*/
import { Refusal, TEXT, type Command } from './command';
import { easternDay } from '../lib/months';
import { readKrillionShare } from '../stats/solved/krillion-share';
import { solved } from '../stats/solved/collector';

export const krillion: Command = {
  definition: {
    name: 'krillion',
    description: 'Save a Krillion result',
    options: [{ type: TEXT, name: 'result', description: 'Paste the copied results', required: true }],
  },
  inChannel: true,

  async run(env, options) {
    const now = new Date();
    const share = readKrillionShare(String(options.result), easternDay(now));
    if (!share) throw new Refusal('That doesn’t look like a Krillion result. It should start with “Krillion #” and a number.');

    await env.DB.prepare(
      `INSERT INTO puzzles (day, game, solved, score, detail, source, saved_at)
       VALUES (?, 'krillion', 1, ?, ?, 'discord', ?)
       ON CONFLICT (day, game) DO UPDATE SET
         solved = 1, score = excluded.score, detail = excluded.detail,
         source = excluded.source, saved_at = excluded.saved_at`
    )
      .bind(share.day, share.score, JSON.stringify({ number: share.number, grid: share.grid }), now.toISOString())
      .run();
    // redo the month's solved summary now rather than waiting for tonight
    await solved.run(env, now);

    return `✅ Krillion #${share.number} · ${share.score.toLocaleString('en-US')} points${share.grid ? ` ${share.grid}` : ''}`;
  },
};
