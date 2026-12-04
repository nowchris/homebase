# listened

The "listened to" row: how many songs I streamed this month, and the most played song for its flyover card.

| File | Who writes it | What it does |
| --- | --- | --- |
| `knobs.ts` | done | the profile name, api root, which minute it runs, timeout |
| `fetch.ts` | **you** | asks stats.fm two questions about a month |
| `compute.ts` | **you** | turns the answers into the row's number, note and highlight |
| `collector.ts` | done | runs nightly at 12:25 am eastern, calls the two above, saves to D1 |

Until `fetch.ts` and `compute.ts` are written, the collector still runs every night and logs `not written yet` to `sync_runs`. That's expected, and it shows the cron trigger is working.

## Steps

**1. Look at the real answer first.** Open this in your browser (November 2026 in Eastern time, in milliseconds):

```
https://api.stats.fm/api/v1/users/chrisnow/streams/stats?after=1793505600000&before=1796101200000
```

Find the field that holds the stream count. It should be around 701, the November count from the Dec 2 test.

**2. Write `fetchMonthStreams`.** `monthRange(month)` already gives you `start` and `end` as `Date`s, so `start.getTime()` is the `after` value. Fetch, check `res.ok`, read the count. Look at `src/pages/api/now-playing.ts` for the fetch-with-timeout pattern.

**3. Write `fetchTopTrack`.** Try `/users/chrisnow/top/tracks` in the browser. It takes a `range` (`weeks`, `months`, `lifetime`), but check whether it also takes `after` and `before` like the stats route. If it does, use them. If it doesn't, you'll need to page through `/users/chrisnow/streams?limit=500&before=<ms>` for the month and count plays per track yourself. That's the harder road, and a good lesson in pagination: `before` moves back each page, and you stop once you're past the start of the month. The `fromStatsfm` helper in `src/lib/now-playing.ts` already turns a stats.fm track into `{ name, artists, image, url }`.

**4. Write `summarize`.** The value is the stream count. The status is `'ready'` (stats.fm has full history, so never approximate). The note can stay `null` for now. The highlight is the flyover card from the canvas:

- kicker: `Most played song`
- title: the song
- sub: the artists, joined with commas
- meta: `` `${plays} plays` ``
- url: the song's Spotify link (the track's `url`), so tapping the card opens it

Return `highlight: null` when there's no top track.

**5. Try it locally.** Run `npm run dev`. The collector only runs at 12:25 am eastern, so fire the cron trigger with a time that lands on it (milliseconds; this one is 12:25 am on Dec 5):

```
http://localhost:4321/cdn-cgi/handler/scheduled?time=1796448300000
```

Then check what it saved:

```
npx wrangler d1 execute homebase --local --command "SELECT * FROM monthly_summaries"
```

The first time, create the local tables with `npm run db:migrate:local`. `SELECT * FROM sync_runs` shows each run and its error, if any.

## Later

- **Backfill.** The percent on each row compares this month with my busiest month, so older months need filling in. Once fetch works, a loop over past months does it.
- **Tests.** `summarize` is a pure function, so it's the easiest thing in the project to test.
