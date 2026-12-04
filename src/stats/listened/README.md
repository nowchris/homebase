# listened

The "listened to" row: how many songs I streamed, and the most played song for its card.

| File | What it does |
| --- | --- |
| `knobs.ts` | the profile name, api root, when it runs, timeout |
| `fetch.ts` | asks stats.fm two questions about a month |
| `compute.ts` | turns the answers into the row's number and highlight card |
| `collector.ts` | runs nightly at 12:25 am eastern, calls the two above, saves to D1 |
| `scripts/backfill-listened.ts` | fills in every past month once, from my laptop |

## How it reads stats.fm

Both questions take a month as `after` and `before` in milliseconds. `monthRange(month)` gives the start and end of a month in eastern time, and `.getTime()` turns each into milliseconds.

**Streams in a month:**

```
GET https://api.stats.fm/api/v1/users/chrisnow/streams/stats?after=…&before=…
→ { "items": { "count": 701, "durationMs": …, … } }
```

The number is `items.count`.

**Most played song in a month:**

```
GET https://api.stats.fm/api/v1/users/chrisnow/top/tracks?after=…&before=…&limit=1
→ { "items": [ { "position": 1, "streams": 16, "track": { … } } ] }
```

`streams` is the play count. `fromStatsfm()` in `src/lib/now-playing.ts` turns the `track` into `{ name, artists, image, url }`. That's the same helper the now playing card uses.

Try either URL in the browser to see the full answer. November 2026 is `after=1793505600000&before=1796101200000`.

## Running it

**Backfill, once:**

```
node scripts/backfill-listened.ts
npx wrangler d1 execute homebase --remote --file data/listened.sql
```

**Test the nightly run locally:** run `npm run dev`, then open the link below, which fires the cron at 12:25 am on Dec 5:

```
http://localhost:4321/cdn-cgi/handler/scheduled?time=1796448300000
```

Check what it saved:

```
npx wrangler d1 execute homebase --local --command "SELECT * FROM monthly_summaries WHERE stat='listened'"
```

## Why the imports end in `.ts`

`fetch.ts`, `compute.ts` and `knobs.ts` import with `.ts` on the end. That lets plain `node` run them from the backfill script, outside Astro. Node needs the real file name, and Vite and Astro accept it either way.
