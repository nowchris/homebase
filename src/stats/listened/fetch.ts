/*
  how i'd build this: YOU BUILD THIS ONE.

  two questions for stats.fm, one function each:
    1. how many songs did i stream in this month?
    2. which song did i play most this month, and how many times?

  the collector (collector.ts) calls these once an hour for the current
  month. they should return plain data and throw if stats.fm doesn't
  answer; the collector logs the error to sync_runs.

  see README.md in this folder for the endpoints and the steps.
*/
import type { MonthKey } from '../../lib/months';
import { monthRange } from '../../lib/months';
import { STATSFM_API, STATSFM_USER, TIMEOUT_MS } from './knobs';

export interface TopTrack {
  name: string;
  artists: string[];
  plays: number;
  image: string | null;
  url: string | null;
}

export async function fetchMonthStreams(month: MonthKey): Promise<number> {
  const { start, end } = monthRange(month);
  // TODO 1: build the /streams/stats url with after and before (milliseconds)
  // TODO 2: fetch it with AbortSignal.timeout(TIMEOUT_MS), throw if !res.ok
  // TODO 3: return the stream count from the json
  void start, end, STATSFM_API, STATSFM_USER, TIMEOUT_MS;
  throw new Error('fetchMonthStreams: not written yet');
}

export async function fetchTopTrack(month: MonthKey): Promise<TopTrack | null> {
  // TODO: see README step 3. return null if the month has no streams
  void month;
  throw new Error('fetchTopTrack: not written yet');
}
