/*
  how i'd build this: the few ways the site writes a date or a length of
  time, in one place, so "Dec 4", "1 hr 12 min" and "3:09" read the same
  on the page, on the cards, in discord and in the weekly wrap.

  the imports end in .ts so the node scripts can load this too.
*/
import { easternDay } from './months.ts';

// 'YYYY-MM-DD' → "Dec 4" (or "Dec 4, 2025"). read at noon UTC, so no time
// zone can tip it into the day before
export function shortDay(day: string, withYear = false): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: withYear ? 'numeric' : undefined,
    timeZone: 'UTC',
  });
}

// a moment → "Dec 4", by new york's calendar
export const shortDate = (moment: Date | string): string => shortDay(easternDay(new Date(moment)));

// 47 → "47 min", 72 → "1 hr 12 min", 120 → "2 hr" (never "0 min")
export function duration(minutes: number): string {
  const total = Math.max(1, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

// 189 seconds → "3:09"
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
