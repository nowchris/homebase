/*
  how i'd build this: a draft is the week's facts, haiku's sentence from
  them, a row in weekly_wraps, and a message in #wrap with two buttons.
  publish makes it the site's intro; redo writes a new sentence from the
  same week and edits the message in place. nothing reaches the site
  until i press publish.

  the buttons carry the week in their id ("wrap:publish:2026-11-30"), so
  the route knows which row they mean without remembering anything.
*/
import { gatherWeek } from './facts';
import { parseWrap, type WrapPart } from './check';

// each line as its own quote line in discord
export const quoted = (sentence: string) =>
  sentence
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => `> ${forDiscord(parseWrap(l))}`)
    .join('\n');
import { writeWrap } from './write';
import { WRAP_CHANNEL_ID } from './knobs';

const BUTTONS = 1; // a row of buttons
const BUTTON = 2;
const GREEN = 3;
const GREY = 2;

// how the sentence looks in discord: names in bold, ratings as stars
export function forDiscord(parts: WrapPart[]) {
  return parts
    .map((p) => ('text' in p ? p.text : 'fact' in p ? `**${p.fact}**` : `${'★'.repeat(Math.floor(p.stars))}${p.stars % 1 ? '½' : ''}`))
    .join('');
}

export function draftMessage(week: string, label: string, sentence: string, note = '') {
  return {
    content: `**Weekly wrap · ${label}**${note ? ` · ${note}` : ''}\n${quoted(sentence)}`,
    allowed_mentions: { parse: [] },
    components: [
      {
        type: BUTTONS,
        components: [
          { type: BUTTON, style: GREEN, label: 'Publish', custom_id: `wrap:publish:${week}` },
          { type: BUTTON, style: GREY, label: 'Redo', custom_id: `wrap:redo:${week}` },
        ],
      },
    ],
  };
}

// write a fresh sentence for the week `now` is in and save it as a draft
// (replacing any earlier draft or published one for that week)
export async function writeDraft(env: Env, now: Date) {
  const { monday, facts } = await gatherWeek(env, now);
  const sentence = await writeWrap(env, facts);
  await env.DB.prepare(
    `INSERT INTO weekly_wraps (week, sentence, facts, status, created_at) VALUES (?, ?, ?, 'draft', ?)
     ON CONFLICT (week) DO UPDATE SET sentence = excluded.sentence, facts = excluded.facts,
       status = 'draft', created_at = excluded.created_at, published_at = NULL`
  )
    .bind(monday, sentence, JSON.stringify(facts), now.toISOString())
    .run();
  return { week: monday, label: facts.week, sentence };
}

// a redo: a new sentence from the facts already saved for that week
export async function rewriteDraft(env: Env, week: string) {
  const row = await env.DB.prepare('SELECT facts FROM weekly_wraps WHERE week = ?').bind(week).first<{ facts: string }>();
  if (!row) throw new Error(`no wrap saved for the week of ${week}`);
  const facts = JSON.parse(row.facts);
  const sentence = await writeWrap(env, facts);
  await env.DB.prepare("UPDATE weekly_wraps SET sentence = ?, status = 'draft', published_at = NULL WHERE week = ?")
    .bind(sentence, week)
    .run();
  return { week, label: facts.week as string, sentence };
}

export async function publish(env: Env, week: string) {
  const row = await env.DB.prepare(
    "UPDATE weekly_wraps SET status = 'published', published_at = ? WHERE week = ? RETURNING sentence, facts"
  )
    .bind(new Date().toISOString(), week)
    .first<{ sentence: string; facts: string }>();
  if (!row) throw new Error(`no wrap saved for the week of ${week}`);
  return { sentence: row.sentence, label: JSON.parse(row.facts).week as string };
}

// the bot posts a draft in #wrap
export async function postDraft(env: Env, draft: { week: string; label: string; sentence: string }) {
  if (!WRAP_CHANNEL_ID) throw new Error('set WRAP_CHANNEL_ID in src/wrap/knobs.ts');
  const token = await env.DISCORD_BOT_TOKEN.get();
  const res = await fetch(`https://discord.com/api/v10/channels/${WRAP_CHANNEL_ID}/messages`, {
    method: 'POST',
    headers: { authorization: `Bot ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(draftMessage(draft.week, draft.label, draft.sentence)),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`discord answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
}
