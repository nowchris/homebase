/*
  how i'd build this: when i open a new bag i post it in #brewing. every
  two hours the worker reads what's new (src/discord/channel.ts), saves
  each post as a brew and reacts ✅. the newest brew is what the site
  calls "currently brewing", so there's no "finished" step: opening the
  next bag replaces it.
*/
import type { Collector } from '../../collectors';
import { readNewMessages } from '../../discord/channel';
import { BREWING_CHANNEL_ID, READ_EVERY_HOURS } from './knobs';
import { readBrewPost } from './post';

export const brewing: Collector = {
  name: 'brewing',
  quiet: true,
  // ten minutes after the krillion read, so the two don't share a minute
  due: (now) => now.getUTCHours() % READ_EVERY_HOURS === 0 && now.getUTCMinutes() === 20,

  async run(env, now) {
    const inbox = await readNewMessages(env, BREWING_CHANNEL_ID, 'brewing_channel_last_read');
    let saved = 0;

    for (const message of inbox.mine) {
      const post = readBrewPost(message.content);
      if (!post) continue;
      await env.DB.prepare(
        `INSERT INTO brews (message_id, bean, roaster, origin, started_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (message_id) DO NOTHING`
      )
        .bind(message.id, post.bean, post.roaster, post.origin, message.timestamp)
        .run();
      saved++;
      await inbox.react(message);
    }

    await inbox.done(now);
    return saved;
  },
};
