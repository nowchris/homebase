/*
  how i'd build this: when i open a new bag, /brew in #brewing with the
  bean (and the roaster, origin, tasting notes and the day i opened it,
  if i like). discord sends it straight here and it's saved on the spot.
  the last bag i told the bot about is the one the site shows, so
  there's no "finished" step: the next /brew replaces it. the reply posts in the channel with a
  ✅, as a log.
*/
import { Refusal, TEXT, type Command } from './command';
import { MAX_FIELD, MAX_NOTES } from '../stats/brewing/knobs';
import { readSince } from '../stats/brewing/since';
import { easternDay, startOfDay } from '../lib/months';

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
      { type: TEXT, name: 'since', description: 'When you opened it, e.g. Dec 1 or 12/1 (today if blank)' },
    ],
  },
  inChannel: true,

  async run(env, options) {
    const bean = field(options.bean);
    if (!bean) throw new Refusal('The bean can’t be empty.');
    const roaster = field(options.roaster);
    const origin = field(options.origin);
    const notes = field(options.notes, MAX_NOTES);
    const today = easternDay(new Date());
    const since = options.since ? readSince(String(options.since), today) : today;
    if (!since) throw new Refusal('I couldn’t read that date. Try Dec 1, 12/1 or 2026-12-01.');
    if (since > today) throw new Refusal('That date is in the future.');

    await env.DB.prepare('INSERT INTO brews (bean, roaster, origin, notes, started_at) VALUES (?, ?, ?, ?, ?)')
      .bind(bean, roaster, origin, notes, since === today ? new Date().toISOString() : startOfDay(since).toISOString())
      .run();

    const tasting = notes ? `\nNotes of ${notes}` : '';
    const opened = since === today ? '' : ` since ${new Date(`${since}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`;
    return `✅ Fueled by **${bean}** coffee${roaster ? ` from ${roaster}` : ''}${origin ? ` (${origin})` : ''}${opened} ☕${tasting}`;
  },
};
