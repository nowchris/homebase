/*
  most collectors run once a night at their own minute (so they don't
  all fire at once). this is that check, written once.
*/
import { easternTime } from '../lib/months';

// due at hour:minute on new york's clock, every day
export const dailyAt = (hour: number, minute: number) => (now: Date) => {
  const clock = easternTime(now);
  return clock.hour === hour && clock.minute === minute;
};
