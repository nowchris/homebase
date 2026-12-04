/*
  how i'd build this: turns what stats.fm said about one month into the
  row the snow report shows. a pure function (data in, data out, no
  fetching, no database) so the collector and the backfill script share
  it, and it's easy to test by calling it with made-up numbers.

  stats.fm has my full history (plus includes the imported spotify
  history), so listened is never "approximate".
*/
import type { Summary } from '../../collectors/summary';
import type { TopTrack } from './fetch.ts';

export function summarize(streams: number, topTrack: TopTrack | null): Summary {
  return {
    value: streams,
    status: 'ready',
    note: null,
    highlight: topTrack
      ? {
          kicker: 'Most played song',
          title: topTrack.name,
          sub: topTrack.artists.slice(0, 3).join(', '),
          meta: `${topTrack.plays} ${topTrack.plays === 1 ? 'play' : 'plays'}`,
          image: topTrack.image,
          url: topTrack.url,
        }
      : null,
  };
}
