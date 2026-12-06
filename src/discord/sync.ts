/*
  how i'd build this: discord only shows a slash command after it's been
  registered with discord's api, using the bot token. rather than a script
  that needs the token on my laptop, the worker does it: once a night (and
  on a test run) it sends the full list from commands.ts. the call is
  "replace all", so a renamed or deleted command disappears too, and
  sending the same list twice changes nothing.

  a new command shouldn't wait for the night, though, so every five
  minutes a second check compares the list with the one last sent (kept
  in app_state) and sends it straight away if it changed. after a deploy
  that adds a command, it shows up in discord within five minutes.

  from scratch: one PUT request with the bot token in the header.
*/
import type { Collector } from '../collectors';
import { easternTime } from '../lib/months';
import { commands } from './commands';
import { GUILD_ID, SYNC_HOUR, SYNC_MINUTE } from './knobs';

export const syncCommands: Collector = {
  name: 'commands',
  due: (now) => {
    const { hour, minute } = easternTime(now);
    return hour === SYNC_HOUR && minute === SYNC_MINUTE;
  },
  async run(env) {
    if (!GUILD_ID) throw new Error('set GUILD_ID in src/discord/knobs.ts');
    const [appId, token] = await Promise.all([env.DISCORD_APP_ID.get(), env.DISCORD_BOT_TOKEN.get()]);

    const res = await fetch(`https://discord.com/api/v10/applications/${appId}/guilds/${GUILD_ID}/commands`, {
      method: 'PUT',
      headers: { authorization: `Bot ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(commands.map((c) => c.definition)),
      signal: AbortSignal.timeout(8000),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`discord answered ${res.status}: ${text.slice(0, 200)}`);
    await env.DB.prepare(
      `INSERT INTO app_state (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    )
      .bind(SENT, sentList(), new Date().toISOString())
      .run();
    return (JSON.parse(text) as unknown[]).length;
  },
};

const SENT = 'discord_commands_sent';
const sentList = () => JSON.stringify(commands.map((c) => c.definition));

export const syncChangedCommands: Collector = {
  name: 'commands',
  quiet: true, // only logs when it actually sent a changed list
  due: (now) => now.getUTCMinutes() % 5 === 0,
  async run(env, now) {
    const last = await env.DB.prepare('SELECT value FROM app_state WHERE key = ?').bind(SENT).first<{ value: string }>();
    if (last?.value === sentList()) return 0;
    return syncCommands.run(env, now);
  },
};
