/*
  how i'd build this: discord sends every slash command to this one url
  as a POST (an "interactions endpoint"), so the bot needs no server of
  its own. three steps:

  1. check the signature, or answer 401
  2. discord's PING (sent when saving the url in the portal) gets a PONG
  3. a command gets "thinking…" straight away (discord gives up after 3
     seconds), then the real work runs in ctx.waitUntil and edits that
     reply when it's done
  4. a button press (the weekly wrap's publish and redo) goes to
     src/discord/buttons.ts, which edits the message the button is on

  only my discord account can use it; everyone else gets a polite no.
  replies are ephemeral (only i see them) unless the command posts in the
  channel on purpose (/krillion, /brew keep a log there). a failure is
  always just for me: the "thinking…" is deleted and a ❌ sent privately.

  from scratch on a plain worker you'd write the same thing in `fetch`.
*/
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { isFromDiscord } from '../../discord/verify';
import { commands, Refusal } from '../../discord/commands';
import { NOT_YOU } from '../../discord/knobs';
import { pressButton } from '../../discord/buttons';

export const prerender = false;

// discord's numbers for these: https://discord.com/developers/docs/interactions/receiving-and-responding
const PING = 1;
const COMMAND = 2;
const BUTTON = 3;
const PONG = 1;
const REPLY = 4;
const THINKING = 5;
const ONLY_ME = 64; // message flag: ephemeral

interface Interaction {
  type: number;
  token: string;
  member?: { user: { id: string } };
  user?: { id: string };
  data?: { name: string; custom_id?: string; options?: { name: string; value: string | number | boolean }[] };
}

export const POST: APIRoute = async ({ request, locals }) => {
  const body = await request.text();
  const [publicKey, appId, me] = await Promise.all([
    env.DISCORD_PUBLIC_KEY.get(),
    env.DISCORD_APP_ID.get(),
    env.DISCORD_USER_ID.get(),
  ]);

  if (!(await isFromDiscord(request, body, publicKey))) {
    return new Response('bad signature', { status: 401 });
  }

  const interaction = JSON.parse(body) as Interaction;
  if (interaction.type === PING) return Response.json({ type: PONG });
  if ((interaction.type !== COMMAND && interaction.type !== BUTTON) || !interaction.data)
    return new Response('unsupported', { status: 400 });

  const userId = interaction.member?.user.id ?? interaction.user?.id;
  if (userId !== me) return Response.json({ type: REPLY, data: { content: NOT_YOU, flags: ONLY_ME } });

  if (interaction.type === BUTTON) {
    const original = `https://discord.com/api/v10/webhooks/${appId}/${interaction.token}/messages/@original`;
    // slow buttons hand back work whose result replaces the message
    const later = (work: () => Promise<object>) =>
      locals.cfContext.waitUntil(
        work().then((message) =>
          fetch(original, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(message) })
        )
      );
    try {
      return Response.json(await pressButton(env, interaction.data.custom_id ?? '', later));
    } catch (error) {
      return Response.json({ type: REPLY, data: { content: `❌ ${String(error).slice(0, 300)}`, flags: ONLY_ME } });
    }
  }

  const command = commands.find((c) => c.definition.name === interaction.data!.name);
  if (!command) return Response.json({ type: REPLY, data: { content: 'Unknown command.', flags: ONLY_ME } });

  const options = Object.fromEntries((interaction.data.options ?? []).map((o) => [o.name, o.value]));

  const reply = `https://discord.com/api/v10/webhooks/${appId}/${interaction.token}`;
  const send = (url: string, method: string, body?: object) =>
    fetch(url, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });

  // the slow part: run the command, then replace "thinking…" with the answer
  const finish = async () => {
    try {
      const content = await command.run(env, options);
      await send(`${reply}/messages/@original`, 'PATCH', { content: content.slice(0, 2000), allowed_mentions: { parse: [] } });
    } catch (error) {
      const why = error instanceof Refusal ? error.message : `Something broke: ${String(error).slice(0, 300)}`;
      if (!command.inChannel) {
        await send(`${reply}/messages/@original`, 'PATCH', { content: `❌ ${why}` });
        return;
      }
      // a public "thinking…" can't turn private, so swap it for a private note
      await send(`${reply}/messages/@original`, 'DELETE');
      await send(reply, 'POST', { content: `❌ ${why}`, flags: ONLY_ME });
    }
  };
  locals.cfContext.waitUntil(finish());

  return Response.json({ type: THINKING, data: { flags: command.inChannel ? 0 : ONLY_ME } });
};
