/*
  how i'd build this: the bot posting a message to a channel is one
  request to discord's api with the bot token. sendMessage throws when it
  doesn't land (the weekly wrap needs to know); postToChannel is for the
  #playing log, where a failed post is logged and ignored, so a discord
  hiccup never loses a session.

  <t:SECONDS:t> is discord's timestamp format: every reader sees it in
  their own time zone, so the log needs no time formatting of its own.
*/
import { DISCORD_API } from './knobs';

export const discordTime = (iso: string) => `<t:${Math.floor(Date.parse(iso) / 1000)}:t>`;

export async function sendMessage(env: Env, channelId: string, message: object) {
  const token = await env.DISCORD_BOT_TOKEN.get();
  const res = await fetch(`${DISCORD_API}/channels/${channelId}/messages`, {
    method: 'POST',
    headers: { authorization: `Bot ${token}`, 'content-type': 'application/json' },
    // no pings, ever: the bot's posts are for reading, not notifications
    body: JSON.stringify({ allowed_mentions: { parse: [] }, ...message }),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`discord answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

export async function postToChannel(env: Env, channelId: string, content: string) {
  if (!channelId) return;
  try {
    await sendMessage(env, channelId, { content });
  } catch (error) {
    console.log(`discord post failed: ${String(error)}`);
  }
}
