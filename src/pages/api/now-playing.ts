/*
  how i'd build this: a tiny api route the page polls for what's playing.
  the work (stats.fm, lanyard fallback, the 60-second cache) lives in
  lib/now-playing-source.ts so the home page can use it too; this file
  only answers the browser.

  `prerender = false` is what makes this run on every request instead of
  being baked into a static file at build time.
*/
import type { APIRoute } from 'astro';
import { currentlyPlaying } from '../../lib/now-playing-source';

export const prerender = false;

export const GET: APIRoute = async () => {
  const body = await currentlyPlaying();
  // our worker cache keeps the answer for 60 seconds, but browsers must
  // never keep it: cloudflare's "browser cache TTL" setting stretches a
  // short public max-age to 4 hours on the way out, which froze the card
  // on one song, so visitors get no-store.
  return Response.json(body, {
    status: body.status === 'unavailable' ? 503 : 200,
    headers: { 'cache-control': 'private, no-store' },
  });
};
