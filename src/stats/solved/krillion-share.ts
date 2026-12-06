/*
  how i'd build this: krillion's "copy results" text, read back into a
  puzzle row. it looks like

    Krillion #144 🦐
    255

    🐟🐟🐟🦑🫧🫧🏮

  but a discord command box flattens the line breaks, so it usually
  arrives as "Krillion #144 🦐 255 🐟🐟🐟🦑🫧🫧🏮". the pattern doesn't care
  about the lines: the number after # names the day (one puzzle a day
  since #1), the first number after that is the score, and whatever's
  left is the emoji row, kept as it is rather than decoded.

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

const SHARE = /krillion\s*#(\d+)\D*?(\d[\d,]*)\s*([\s\S]*)$/i;

// postedDay: the eastern day it was sent, the fallback when the number
// lands somewhere implausible (a typo, or the anchor is off)
export function readKrillionShare(text: string, postedDay: string): KrillionShare | null {
  const match = SHARE.exec(text.trim());
  if (!match) return null;
  const number = Number(match[1]);
  const score = Number(match[2].replace(/,/g, ''));
  if (!Number.isFinite(score)) return null;

  const fromNumber = addDays(KRILLION_DAY_ONE, number - 1);
  const apart = Math.abs(Date.parse(fromNumber) - Date.parse(postedDay)) / 86_400_000;
  const grid = match[3].replace(/\s+/g, '') || null;
  return { number, day: apart <= 7 ? fromNumber : postedDay, score, grid };
}
