/*
  how i'd build this: a channel i post into is a tiny inbox. each reader
  (#solved, #brewing) asks discord for whatever arrived after the last
  message it read, keeps my own, and moves its bookmark forward. the
  bookmark lives in app_state under the reader's own key.

  discord ids grow over time, so "after the bookmark" never repeats a
  message, and a missed run just reads more next time.

  from scratch: a polling reader with a cursor, the same shape as reading
  a queue, except the queue is a chat channel.
*/
const API = 'https://discord.com/api/v10';

export interface Message {
  id: string;
  content: string;
  timestamp: string;
  author: { id: string };
}

// snowflake ids are too big for a js number, so compare them as BigInts
const byId = (a: Message, b: Message) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1);

export async function readNewMessages(env: Env, channelId: string, bookmark: string) {
  const db = env.DB;
  const [token, me] = await Promise.all([env.DISCORD_BOT_TOKEN.get(), env.DISCORD_USER_ID.get()]);
  const headers = { authorization: `Bot ${token}` };

  const last = await db.prepare('SELECT value FROM app_state WHERE key = ?').bind(bookmark).first<{ value: string }>();
  // first ever run: no bookmark yet, so read the latest 50 and start from there
  const query = last ? `after=${last.value}&limit=50` : 'limit=50';
  const res = await fetch(`${API}/channels/${channelId}/messages?${query}`, {
    headers,
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`discord answered ${res.status}`);
  const all = ((await res.json()) as Message[]).sort(byId);

  return {
    // only my messages count; anyone else in the channel is ignored
    mine: all.filter((m) => m.author.id === me),

    // the ✅ is only a receipt, so a failed reaction doesn't matter
    react: (message: Message) =>
      fetch(`${API}/channels/${channelId}/messages/${message.id}/reactions/%E2%9C%85/@me`, {
        method: 'PUT',
        headers,
        signal: AbortSignal.timeout(5000),
      }).catch(() => {}),

    // call once the messages are saved, so a crash halfway reads them again
    done: async (now: Date) => {
      if (!all.length) return;
      await db
        .prepare(
          `INSERT INTO app_state (key, value, updated_at) VALUES (?, ?, ?)
           ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
        )
        .bind(bookmark, all[all.length - 1].id, now.toISOString())
        .run();
    },
  };
}
