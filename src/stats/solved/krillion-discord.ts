/*
  how i'd build this: after a krillion i hit "copy results" and paste it
  into #solved. every two hours the worker reads whatever's new in that
  channel, keeps my own messages that look like a share, saves each one as
  that day's krillion, and reacts ✅ so i can see it landed.

  "what's new" is remembered as the id of the last message read (kept in
  app_state). discord ids grow over time, so asking for messages after it
  never repeats one, and a missed run just reads more next time.

  from scratch: a polling reader with a cursor. the same shape as reading
  a queue, except the queue is a chat channel.
*/
import type { Collector } from '../../collectors';
import { easternDay } from '../../lib/months';
import { solved } from './collector';
import { readKrillionShare } from './krillion-share';
import { READ_EVERY_HOURS, SOLVED_CHANNEL_ID } from './knobs';

interface Message {
  id: string;
  content: string;
  timestamp: string;
  author: { id: string };
}

const CURSOR = 'solved_channel_last_read';
const API = 'https://discord.com/api/v10';

// snowflake ids are too big for a js number, so compare them as BigInts
const byId = (a: Message, b: Message) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1);

export const krillionDiscord: Collector = {
  name: 'krillion',
  quiet: true, // twelve runs a day, most of them reading nothing
  due: (now) => now.getUTCHours() % READ_EVERY_HOURS === 0 && now.getUTCMinutes() === 10,

  async run(env, now) {
    const db = env.DB;
    const [token, me] = await Promise.all([env.DISCORD_BOT_TOKEN.get(), env.DISCORD_USER_ID.get()]);
    const headers = { authorization: `Bot ${token}` };

    const cursor = await db.prepare('SELECT value FROM app_state WHERE key = ?').bind(CURSOR).first<{ value: string }>();
    // first ever run: no cursor, so read the latest 50 and start from there
    const query = cursor ? `after=${cursor.value}&limit=50` : 'limit=50';
    const res = await fetch(`${API}/channels/${SOLVED_CHANNEL_ID}/messages?${query}`, {
      headers,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`discord answered ${res.status}`);
    const messages = ((await res.json()) as Message[]).sort(byId);
    if (!messages.length) return 0;

    let saved = 0;
    for (const message of messages) {
      if (message.author.id !== me) continue;
      const share = readKrillionShare(message.content, easternDay(new Date(message.timestamp)));
      if (!share) continue;

      // a re-paste of the same day replaces it (the latest paste wins)
      await db
        .prepare(
          `INSERT INTO puzzles (day, game, solved, score, detail, source, saved_at)
           VALUES (?, 'krillion', 1, ?, ?, 'discord', ?)
           ON CONFLICT (day, game) DO UPDATE SET
             solved = 1, score = excluded.score, detail = excluded.detail,
             source = excluded.source, saved_at = excluded.saved_at`
        )
        .bind(share.day, share.score, JSON.stringify({ number: share.number, grid: share.grid }), now.toISOString())
        .run();
      saved++;

      // the ✅ is only a receipt, so a failed reaction doesn't matter
      await fetch(`${API}/channels/${SOLVED_CHANNEL_ID}/messages/${message.id}/reactions/%E2%9C%85/@me`, {
        method: 'PUT',
        headers,
        signal: AbortSignal.timeout(5000),
      }).catch(() => {});
    }

    const newest = messages[messages.length - 1].id;
    await db
      .prepare(
        `INSERT INTO app_state (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      )
      .bind(CURSOR, newest, now.toISOString())
      .run();

    // redo the month's solved summary now rather than waiting for tonight
    if (saved) await solved.run(env, now);
    return saved;
  },
};
