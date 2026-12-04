/*
  how i'd build this: YOU BUILD THIS ONE.

  turns what stats.fm said about one month into the row the snow report
  shows. pure function: data in, data out, no fetching, no database, so
  it's easy to test by calling it with made-up numbers.
*/
import type { TopTrack } from './fetch';

export interface ListenedSummary {
  value: number; // the big number on the row
  status: 'ready' | 'approx';
  note: string | null; // the small text after the label, or null
  highlight: { kicker: string; title: string; sub: string; meta: string; image: string | null } | null;
}

export function summarize(streams: number, topTrack: TopTrack | null): ListenedSummary {
  // TODO: see README step 4
  void streams, topTrack;
  throw new Error('summarize: not written yet');
}
