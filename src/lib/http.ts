/*
  how i'd build this: every outside api the site talks to gets asked the
  same way: a fetch with a time limit (a slow upstream shouldn't hold a
  page or a cron run hostage), an error when it doesn't answer 200, and
  the body read as json.

  `name` is what the error calls it ("stats.fm /streams answered 503"),
  rather than the url, because some urls carry an api key and errors end
  up in the sync_runs log.
*/
export async function getJson<T>(url: string | URL, name: string, timeoutMs = 5000, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`${name} answered ${res.status}`);
  return (await res.json()) as T;
}
