## This project

See README.md for how homebase fits together. When working in it:

- Write code the way it's already written: a `how i'd build this` comment at the top of each file explaining the approach (lowercase, first person), and comments that say why, not what.
- Put tunable numbers (schedules, ids, limits, timeouts) in the stat's or feature's `knobs.ts`, not inline.
- Reuse the shared helpers instead of writing another copy: `src/lib/format.ts` for "Dec 4", "1 hr 12 min" and "3:09", `src/lib/http.ts` for fetching JSON from an api, `src/lib/statsfm.ts` for stats.fm, `src/collectors/schedule.ts` for nightly schedules, `src/lib/motion/calm.ts` for reduced motion.
- In Svelte markup, don't dodge whitespace with a `>` dangling on the next line. Write the sentence with its spaces, use `{' '}` where a space has to survive a block edge, and make a box `inline-flex` when the line breaks between its children shouldn't render.
- Never put secrets in the repo or in chat. They live in the Cloudflare Secrets Store (bindings in `wrangler.jsonc`) or GitHub secrets.
- Never add placeholder or made-up activity data to the live database, and don't change live data without asking.
- Keep third-party polling gentle: prefer slash commands and sockets to polling, and quiet collectors that only log when something changed.
- New tables go in a new numbered file in `migrations/`; never edit one that's been deployed.
- Commit messages are short and lowercase (`area: what changed`), with no co-author or session trailers.

## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

Local dev reads the live D1 database (`"remote": true` in `wrangler.jsonc`). To test against local data instead, remove that line, run `npm run db:migrate:local`, and put it back before committing.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
