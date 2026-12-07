/*
  how i'd build this: a button press arrives at the same interactions url
  as a slash command, with the button's custom_id ("wrap:publish:<week>").
  publish is quick, so it answers by editing the message straight away.
  redo asks haiku again, which takes a few seconds, so it says "working
  on it" first (discord's 3-second rule) and edits the message after.
*/
import { draftMessage, forDiscord, publish, rewriteDraft } from '../wrap/draft';
import { parseWrap } from '../wrap/check';

const UPDATE = 7; // edit the message the button is on
const DEFER_UPDATE = 6; // "working on it", edit later

export async function pressButton(
  env: Env,
  customId: string,
  later: (work: () => Promise<object>) => void
): Promise<object> {
  const [scope, action, week] = customId.split(':');
  if (scope !== 'wrap' || !week) return { type: UPDATE, data: { content: 'That button doesn’t do anything anymore.', components: [] } };

  if (action === 'publish') {
    const { sentence, label } = await publish(env, week);
    return {
      type: UPDATE,
      data: {
        content: `**Weekly wrap · ${label}** · ✅ published\n> ${forDiscord(parseWrap(sentence))}`,
        components: [],
        allowed_mentions: { parse: [] },
      },
    };
  }

  if (action === 'redo') {
    later(async () => {
      try {
        const draft = await rewriteDraft(env, week);
        return draftMessage(draft.week, draft.label, draft.sentence, 'redone');
      } catch (error) {
        const row = await env.DB.prepare('SELECT sentence, facts FROM weekly_wraps WHERE week = ?').bind(week).first<{ sentence: string; facts: string }>();
        const label = row ? (JSON.parse(row.facts).week as string) : week;
        return draftMessage(week, label, row?.sentence ?? '', `❌ redo failed: ${String(error).slice(0, 120)}`);
      }
    });
    return { type: DEFER_UPDATE };
  }

  return { type: UPDATE, data: { content: 'Unknown button.', components: [] } };
}
