/*
  how i'd build this: one month of viewings in, the row the snow report
  shows out. the number is how many films i logged that month. the
  flyover card shows my latest review that month, or the latest film if i
  didn't review anything.

  a pure function, so the export import script and the daily collector
  both use it and can never disagree.
*/
import type { Summary } from '../../collectors/summary';
import { FIRST_LINE_MAX } from './knobs.ts';

export interface Watch {
  watched_date: string;
  title: string;
  year: number | null;
  rating: number | null;
  rewatch: number;
  review: string | null;
  poster: string | null;
  link: string | null;
}

// 3.5 -> ★★★½
export function stars(rating: number | null) {
  if (!rating) return 'No rating';
  return '★'.repeat(Math.floor(rating)) + (rating % 1 ? '½' : '');
}

// the review up to its first sentence, trimmed to fit the card
export function firstLine(review: string) {
  const line = review.split(/(?<=[.!?])\s|\n/)[0].trim();
  return line.length > FIRST_LINE_MAX ? `${line.slice(0, FIRST_LINE_MAX - 1).trimEnd()}…` : line;
}

export function summarizeWatched(watches: Watch[]): Summary {
  // newest first; same-day ties keep whichever was logged last
  const sorted = [...watches].sort((a, b) => b.watched_date.localeCompare(a.watched_date));
  const reviewed = sorted.find((w) => w.review);
  const pick = reviewed ?? sorted[0];

  return {
    value: watches.length,
    status: 'ready',
    note: null,
    highlight: pick
      ? {
          kicker: reviewed ? 'Latest review' : 'Last watched',
          title: pick.year ? `${pick.title} (${pick.year})` : pick.title,
          sub: stars(pick.rating),
          meta: reviewed ? firstLine(reviewed.review!) : pick.rewatch ? 'Rewatch' : 'First watch',
          image: pick.poster,
          // the review (or diary entry) on letterboxd
          url: pick.link,
        }
      : null,
  };
}
