/*
  how i'd build this: the public api for the snow report, one month at a
  time: /api/activity/2026-11. it returns exactly what the page shows and
  nothing more, so anything private stays in D1.

  from scratch: read the month out of the url, check it looks like
  YYYY-MM, query, answer with json. astro puts [month] from the filename
  into `params` for you.
*/
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getMonthSummaries } from '../../../lib/summaries';
import type { MonthKey } from '../../../lib/months';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  const month = params.month ?? '';
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return Response.json({ error: 'month should look like 2026-11' }, { status: 400 });
  }

  const summaries = await getMonthSummaries(env.DB, month as MonthKey);
  return Response.json(
    { month, stats: Object.fromEntries(summaries) },
    // summaries change at most hourly
    { headers: { 'cache-control': 'public, max-age=300' } }
  );
};
