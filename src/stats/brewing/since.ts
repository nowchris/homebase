/*
  how i'd build this: /brew's optional "since" box, for a bag i opened a
  few days before telling the bot. it takes the ways i'd actually type a
  date: 2026-12-01, 12/1, 12/1/26, Dec 1, December 1 2026, today,
  yesterday. a date with no year is the most recent one that isn't in the
  future (so "12/30" typed on jan 2 means last year).

  from scratch: three regular expressions and a check that the date is
  real (no feb 30).
*/
import { addDays } from '../../lib/months';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const pad = (n: number) => String(n).padStart(2, '0');

// returns 'YYYY-MM-DD', or null when it can't tell
export function readSince(text: string, today: string): string | null {
  const t = text.trim().toLowerCase();
  if (t === 'today') return today;
  if (t === 'yesterday') return addDays(today, -1);

  let y: number | undefined, m: number, d: number;
  let match;
  if ((match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))) {
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else if ((match = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(t))) {
    [m, d] = [Number(match[1]), Number(match[2])];
    if (match[3]) y = Number(match[3].length === 2 ? `20${match[3]}` : match[3]);
  } else if ((match = /^([a-z]{3,})\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?$/.exec(t))) {
    m = MONTHS.indexOf(match[1].slice(0, 3)) + 1;
    d = Number(match[2]);
    if (match[3]) y = Number(match[3]);
  } else {
    return null;
  }

  const year = y ?? Number(today.slice(0, 4));
  let day = `${year}-${pad(m)}-${pad(d)}`;
  // no year given and that lands in the future: it meant last year
  if (!y && day > today) day = `${year - 1}-${pad(m)}-${pad(d)}`;
  // a real date round-trips unchanged (2026-02-30 would come back as 03-02)
  if (!m || addDays(day, 0) !== day) return null;
  return day;
}
