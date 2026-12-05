/*
  how i'd build this: the bot posting a message to a channel is one
  request to discord's api with the bot token. used for the #playing log.
  a failed post is logged and ignored, so a discord hiccup never loses a
  session.

  <t:SECONDS:t> is discord's timestamp format: every reader sees it in
  their own time zone, so the log needs no time formatting of its own.
*/
export const discordTime = (iso: string) => `<t:${Math.floor(Date.parse(iso) / 1000)}:t>`;

export async function postToChannel(env: Env, channelId: string, content: string) {
  if (!channelId) return;
  try {
    const token = await env.DISCORD_BOT_TOKEN.get();
    const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
      method: 'POST',
      headers: { authorization: `Bot ${token}`, 'content-type': 'application/json' },
      // no pings, ever: the log is for reading, not notifications
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.log(`discord post failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  } catch (error) {
    console.log(`discord post failed: ${String(error)}`);
  }
}
