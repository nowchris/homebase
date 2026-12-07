/*
  how i'd build this: once a week (sunday 9 pm eastern), write the week's
  draft and post it in #wrap for my ok. it waits there until i press
  publish or redo.
*/
import type { Collector } from '../collectors';
import { dailyAt } from '../collectors/schedule';
import { easternDay } from '../lib/months';
import { RUN_HOUR, RUN_MINUTE, RUN_WEEKDAY } from './knobs';
import { postDraft, writeDraft } from './draft';

export const wrap: Collector = {
  name: 'wrap',
  due: (now) => new Date(`${easternDay(now)}T12:00:00Z`).getUTCDay() === RUN_WEEKDAY && dailyAt(RUN_HOUR, RUN_MINUTE)(now),
  async run(env, now) {
    await postDraft(env, await writeDraft(env, now));
    return 1;
  },
};
