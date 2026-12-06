/*
  how i'd build this: when i open a new bag, /brew in #brewing with the
  bean (and the roaster and origin if i like). discord sends it straight
  here and it's saved on the spot. the newest brew is what the site calls
  "currently brewing", so there's no "finished" step: the next bag
  replaces it. the reply posts in the channel with a ✅, as a log.
*/
import { Refusal, TEXT, type Command } from './command';
import { MAX_FIELD } from '../stats/brewing/knobs';

const field = (value: unknown) => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length > MAX_FIELD) throw new Refusal(`Keep each field under ${MAX_FIELD} characters.`);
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
    ],
  },
  inChannel: true,

  async run(env, options) {
    const bean = field(options.bean);
    if (!bean) throw new Refusal('The bean can’t be empty.');
    const roaster = field(options.roaster);
    const origin = field(options.origin);

    await env.DB.prepare('INSERT INTO brews (bean, roaster, origin, started_at) VALUES (?, ?, ?, ?)')
      .bind(bean, roaster, origin, new Date().toISOString())
      .run();

    return `✅ Now brewing **${bean}**${roaster ? ` from ${roaster}` : ''}${origin ? ` (${origin})` : ''} ☕`;
  },
};
