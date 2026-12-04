/*
  how i'd build this: the snow report counts by season, and a season is
  just three calendar months: winter is december, january and february,
  spring march to may, summer june to august, fall september to november.
  collectors keep writing one row per month; these helpers group months
  into seasons when the page reads them.

  winter is the awkward one, since it starts in one year and ends in the
  next. its key uses the year it starts: december 2026 to february 2027
  is '2026-winter'.

  from scratch this is a lookup table from month number to season, which
  is all SEASON_OF is.
*/
import { monthKey, type MonthKey } from './months';

export type SeasonName = 'winter' | 'spring' | 'summer' | 'fall';
export type SeasonKey = `${number}-${SeasonName}`;

// month number (1-12) -> season
const SEASON_OF: SeasonName[] = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'fall', 'fall', 'fall', 'winter'];

/*
  one-off exceptions: a month that counts toward a different season.
  collection started in late 2026, so november 2026 rides along with the
  first winter instead of a fall that's mostly empty. it moves out of
  fall entirely, so it's never counted twice.
*/
const MOVED: Record<string, SeasonKey> = {
  '2026-11': '2026-winter',
};

// the month each season starts in
const FIRST_MONTH: Record<SeasonName, number> = { winter: 12, spring: 3, summer: 6, fall: 9 };

export function seasonOf(month: string): SeasonKey {
  if (MOVED[month]) return MOVED[month];
  const [year, m] = month.split('-').map(Number);
  const name = SEASON_OF[m - 1];
  // january and february belong to the winter that started the december before
  const startYear = name === 'winter' && m < 12 ? year - 1 : year;
  return `${startYear}-${name}`;
}

export const currentSeason = (now = new Date()) => seasonOf(monthKey(now));

export function seasonMonths(season: SeasonKey): MonthKey[] {
  const [year, name] = season.split('-') as [string, SeasonName];
  const first = FIRST_MONTH[name];
  const usual = [0, 1, 2].map((i) => {
    const m = ((first - 1 + i) % 12) + 1;
    const y = Number(year) + (first + i > 12 ? 1 : 0);
    return `${y}-${String(m).padStart(2, '0')}` as MonthKey;
  });
  const movedIn = Object.keys(MOVED).filter((m) => MOVED[m] === season) as MonthKey[];
  return [...movedIn, ...usual.filter((m) => seasonOf(m) === season)].sort();
}

// "winter", or "winter 2026–27" for a season that isn't this one
export function seasonLabel(season: SeasonKey, withYear = false) {
  const [year, name] = season.split('-') as [string, SeasonName];
  if (!withYear) return name;
  return name === 'winter' ? `${name} ${year}–${String(Number(year) + 1).slice(2)}` : `${name} ${year}`;
}
