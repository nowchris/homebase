/*
  how i'd build this: krillion's "copy results" text, read back into a
  puzzle row. it looks like

    Krillion #144 🦐
    255

    🐟🐟🐟🦑🫧🫧🏮

  the number names the day (one puzzle a day since #1), the next line is
  the score, and the emoji row is kept as it is rather than decoded.

  from scratch: one regular expression and a little date math.
*/
import { addDays } from '../../lib/months';
import { KRILLION_DAY_ONE } from './knobs';

export interface KrillionShare {
  number: number;
  day: string; // 'YYYY-MM-DD'
  score: number;
  grid: string | null;
}

const SHARE = /krillion[ \t]*#(\d+)[^\n]*\n\s*([\d,]+)[ \t]*(?:\n\s*(\S[^\n]*))?/i;

// postedDay: the eastern day the message was posted, the fallback when
// the number lands somewhere implausible (a typo, or the anchor is off)
export function readKrillionShare(text: string, postedDay: string): KrillionShare | null {
  const match = SHARE.exec(text);
  if (!match) return null;
  const number = Number(match[1]);
  const score = Number(match[2].replace(/,/g, ''));
  if (!Number.isFinite(score)) return null;

  const fromNumber = addDays(KRILLION_DAY_ONE, number - 1);
  const apart = Math.abs(Date.parse(fromNumber) - Date.parse(postedDay)) / 86_400_000;
  return { number, day: apart <= 7 ? fromNumber : postedDay, score, grid: match[3]?.trim() ?? null };
}
