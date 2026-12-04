/*
  how i'd build this: a cloudflare worker is an object with a handler per
  kind of event. `fetch` answers web requests, `scheduled` runs when a cron
  trigger fires. astro's adapter already provides `fetch` (that's the whole
  site), so this file keeps it and adds `scheduled` next to it.

  from scratch you'd write `export default { fetch, scheduled }` yourself;
  the only thing astro adds is the page rendering inside `handle`.
*/
import { handle } from '@astrojs/cloudflare/handler';
import { runDue } from './collectors';

export default {
  fetch: handle,

  async scheduled(controller, env, ctx) {
    // waitUntil keeps the worker alive until the collectors finish
    ctx.waitUntil(runDue(env, new Date(controller.scheduledTime)));
  },
} satisfies ExportedHandler<Env>;
