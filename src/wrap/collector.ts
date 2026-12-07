/*
  how i'd build this: once a week (sunday 9 pm eastern), write the week's
  draft and post it in #wrap for my ok. it waits there until i press
  publish; if i never do, the site keeps last week's, then falls back to
  the live sentence.
*/
import type { Collector } from '../collectors';
import { easternDay, easternTime } from '../lib/months';
import { RUN_HOUR, RUN_MINUTE, RUN_WEEKDAY } from './knobs';
import { postDraft, writeDraft } from './draft';

export const wrap: Collector = {
  name: 'wrap',
  due: (now) => {
    const { hour, minute } = easternTime(now);
    const weekday = new Date(`${easternDay(now)}T12:00:00Z`).getUTCDay();
    return weekday === RUN_WEEKDAY && hour === RUN_HOUR && minute === RUN_MINUTE;
  },
  async run(env, now) {
    await postDraft(env, await writeDraft(env, now));
    return 1;
  },
};
