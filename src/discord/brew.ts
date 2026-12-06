/*
  how i'd build this: when i open a new bag, /brew in #brewing with the
  bean (and the roaster, origin and tasting notes if i like). discord
  sends it straight here and it's saved on the spot. the newest brew is
  what the site calls "currently brewing", so there's no "finished"
  step: the next bag replaces it. the reply posts in the channel with a
  ✅, as a log.
*/
import { Refusal, TEXT, type Command } from './command';
import { MAX_FIELD, MAX_NOTES } from '../stats/brewing/knobs';

const field = (value: unknown, max = MAX_FIELD) => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length > max) throw new Refusal(`Keep that under ${max} characters.`);
  return text || null;
};

export const brew: Command = {
  definition: {
    name: 'brew',
    description: 'Start a new bag of coffee',
    options: [
      { type: TEXT, name: 'bean', description: 'The coffee, e.g. Guji Natural', required: true },
      { type: TEXT, name: 'roaster', description: 'Who roasted it' },
      { type: TEXT, name: 'origin', description: 'Where it’s from' },
      { type: TEXT, name: 'notes', description: 'Tasting notes, e.g. blueberry, jasmine' },
    ],
  },
  inChannel: true,

  async run(env, options) {
    const bean = field(options.bean);
    if (!bean) throw new Refusal('The bean can’t be empty.');
    const roaster = field(options.roaster);
    const origin = field(options.origin);
    const notes = field(options.notes, MAX_NOTES);

    await env.DB.prepare('INSERT INTO brews (bean, roaster, origin, notes, started_at) VALUES (?, ?, ?, ?, ?)')
      .bind(bean, roaster, origin, notes, new Date().toISOString())
      .run();

    const tasting = notes ? `\nNotes of ${notes}` : '';
    return `✅ Now brewing **${bean}**${roaster ? ` from ${roaster}` : ''}${origin ? ` (${origin})` : ''} ☕${tasting}`;
  },
};
