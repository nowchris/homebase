/*
  how i'd build this: /wrap writes a draft for the week so far, on the
  spot, instead of waiting for sunday night. it lands in #wrap with the
  same publish and redo buttons. handy for trying the wrap out, or for
  a week that deserves its own sentence early.
*/
import type { Command } from './command';
import { postDraft, writeDraft } from '../wrap/draft';

export const wrap: Command = {
  definition: { name: 'wrap', description: 'Write this week’s wrap now and post the draft in #wrap' },
  async run(env) {
    const draft = await writeDraft(env, new Date());
    await postDraft(env, draft);
    return `Draft for ${draft.label} is in #wrap.`;
  },
};
