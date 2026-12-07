/*
  how i'd build this: "december" means december in new york, not in UTC,
  so a song at 11pm on nov 30 eastern counts for november even though the
  server's clock already says december 1. everything that buckets by
  month or day goes through here, so they all agree.

  from scratch: ask Intl what the wall clock in new york reads at a given
  instant. that gives the month key, and comparing it with UTC gives the
  offset (5 hours in winter, 4 in summer), which is how midnight on the 1st
  turns into an exact instant. no date library, the runtime's Intl does it.
*/
const TIME_ZONE = 'America/New_York';

const pad = (n: number) => String(n).padStart(2, '0');

// 'YYYY-MM'
export type MonthKey = `${number}-${string}`;

function wallClock(date: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour'), minute: get('minute'), second: get('second') };
}

// which month a moment belongs to, in new york
export function monthKey(date: Date): MonthKey {
  const { year, month } = wallClock(date);
  return `${year}-${pad(month)}` as MonthKey;
}

// [start, end) of a month as exact instants
export function monthRange(key: MonthKey): { start: Date; end: Date } {
  return { start: startOfDay(`${key}-01`), end: startOfDay(`${nextMonth(key)}-01`) };
}

export function previousMonth(key: MonthKey): MonthKey {
  const [year, month] = key.split('-').map(Number);
  return (month === 1 ? `${year - 1}-12` : `${year}-${pad(month - 1)}`) as MonthKey;
}

export function nextMonth(key: string): MonthKey {
  const [year, month] = key.split('-').map(Number);
  return (month === 12 ? `${year + 1}-01` : `${year}-${pad(month + 1)}`) as MonthKey;
}

// hour and minute on new york's clock, for "run at 12:05 am eastern"
export function easternTime(date: Date) {
  const { hour, minute } = wallClock(date);
  return { hour, minute };
}

// which day a moment belongs to, in new york: 'YYYY-MM-DD'
export function easternDay(date: Date): string {
  const { year, month, day } = wallClock(date);
  return `${year}-${pad(month)}-${pad(day)}`;
}

// a 'YYYY-MM-DD' moved by whole days (calendar math, so it ignores clock changes)
export function addDays(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// the instant new york's clock reads midnight on a day
export function startOfDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d);
  const w = wallClock(new Date(guess));
  const offset = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second) - guess;
  return new Date(guess - offset);
}
