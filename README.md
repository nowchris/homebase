# homebase

The code behind [chris-snow.com](https://chris-snow.com): a personal site that reports what I've been listening to, watching, playing, solving, saving and committing, live where it can be and in 60-day windows where it can't.

Astro + Svelte 5 + Tailwind 4, running on Cloudflare Workers with a D1 database.

## How it works

- **Collectors** fetch each source on a schedule and save to D1. One cron fires every minute (`src/worker.ts`); each collector in `src/collectors/index.ts` says when it's due. Most run nightly; quiet ones (game sessions every 2 minutes, the command sync) only log when something changed.
- **The home page** reads D1 on each request: the live intro sentence, the six stat rows over the last 60 days (`src/lib/window.ts`), the solved bubbles and the coffee cup.
- **Live bits** come straight from the browser: now playing polls `/api/now-playing` (stats.fm), and the "playing now" marker listens to Lanyard's socket for my Discord presence.
- **Code changes** come from my laptop (`scripts/code-daily.ts`, run nightly by launchd), since that's where the repos are. Only days, file hashes and line counts are uploaded. `--dry-run` shows what would be counted.
- **Discord** is the control panel. The bot answers slash commands at `/api/discord`:
  - `/status`: when each collector last ran and how it went
  - `/krillion`: paste a Krillion result to save it
  - `/brew`: start a new bag of coffee
  - `/wrap`: write this week's wrap now (it also drafts itself Sunday at 9 pm)

  Game sessions post to #playing; wraps post to #wrap with Publish and Redo buttons.
- **The weekly wrap** (`src/wrap`): the week's facts go to Claude Haiku, which writes a few superlative lines in my voice. Every name and number is checked against those facts before a draft is saved.
- **NYT puzzles** come from a GitHub Action (`.github/workflows/nyt.yml`) twice a day, since the NYT needs a logged-in session.

## Where things live

| Path | What's there |
| --- | --- |
| `src/stats/<stat>/` | one folder per stat: its collector, summarizer and `knobs.ts` (schedules, ids, limits) |
| `src/collectors/` | the list of collectors and the per-minute dispatcher |
| `src/discord/` | slash commands, buttons, request verification, posting |
| `src/wrap/` | the weekly wrap: facts, the Haiku request, the checker, drafts |
| `src/lib/` | shared helpers: time windows, date and duration formatting, api fetches, stats.fm, live state, presence, now playing, the bubble's phrases and effects |
| `src/components/` | the page's pieces (`StatRow`, `Intro`, `Bubble`, `Brewing`, `WorkList`; `Arcade` is shelved, on no page yet) |
| `src/content/projects/` | the work list, one markdown file per project |
| `migrations/` | D1 schema, applied in order on deploy |
| `scripts/` | one-off importers run from my laptop (Letterboxd, stats.fm backfill, Krillion history, the first Steam snapshot) and the NYT job |

Each `knobs.ts` holds the numbers worth tuning, so changing a schedule or an id never means digging through logic.

## Running it

```sh
npm install
npm run dev        # http://localhost:4321
```

Local dev reads the **live** D1 database (`"remote": true` in `wrangler.jsonc`), so the page shows real data without a local copy.

Secrets live in the Cloudflare Secrets Store, never in the repo: `STEAM_API_KEY`, `STEAM_ID64`, `YOUTUBE_API_KEY`, `DISCORD_APP_ID`, `DISCORD_PUBLIC_KEY`, `DISCORD_BOT_TOKEN`, `DISCORD_USER_ID`, `ANTHROPIC_API_KEY`. The NYT job's cookie is a GitHub secret. `data/` (private exports) is gitignored.

## Deploying

Push to `main`. Cloudflare builds and deploys the Worker and applies any new migrations. New Discord commands register themselves within five minutes of a deploy.
