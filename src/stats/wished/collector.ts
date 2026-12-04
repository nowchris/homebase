/*
  how i'd build this: once a night, read the whole wishlist (it's one
  request), add any game that's new, look up names for a few that don't
  have one yet, mark anything that vanished as removed, then redo the
  summary for every month that changed plus this month and last.

  the first run sees every game for the first time, so it rebuilds every
  month back to my oldest wishlist add.
*/
import type { Collector } from '../../collectors';
import { upsertSummary } from '../../collectors/summary';
import { easternTime, monthKey, previousMonth, monthRange, type MonthKey } from '../../lib/months';
import { getAppDetails, getWishlist, steamCredentials } from '../../lib/steam';
import { NAME_LOOKUPS_PER_RUN, RUN_HOUR, RUN_MINUTE } from './knobs';
import { summarizeWished, type WishlistRow } from './summarize';

export const wished: Collector = {
  name: 'wished',
  due: (now) => {
    const { hour, minute } = easternTime(now);
    return hour === RUN_HOUR && minute === RUN_MINUTE;
  },
  async run(env, now) {
    const db = env.DB;
    const items = await getWishlist(env);
    const { steamid } = await steamCredentials(env);
    const wishlistUrl = `https://store.steampowered.com/wishlist/profiles/${steamid}/`;
    const known = new Map(
      (await db.prepare('SELECT appid, name, added_at, removed_at FROM steam_wishlist').all<WishlistRow & { removed_at: string | null }>())
        .results.map((r) => [r.appid, r])
    );
    const current = new Set(items.map((i) => i.appid));
    const stamp = now.toISOString();
    const touched = new Set<string>([monthKey(now), previousMonth(monthKey(now))]);
    const writes: D1PreparedStatement[] = [];

    for (const item of items) {
      if (known.has(item.appid) && !known.get(item.appid)!.removed_at) continue;
      const added = new Date(item.date_added * 1000);
      touched.add(monthKey(added));
      writes.push(
        db
          .prepare(
            `INSERT INTO steam_wishlist (appid, added_at) VALUES (?, ?)
             ON CONFLICT (appid) DO UPDATE SET added_at = excluded.added_at, removed_at = NULL`
          )
          .bind(item.appid, added.toISOString())
      );
    }
    for (const [appid, row] of known) {
      if (!current.has(appid) && !row.removed_at) {
        writes.push(db.prepare('UPDATE steam_wishlist SET removed_at = ? WHERE appid = ?').bind(stamp, appid));
      }
    }
    if (writes.length) await db.batch(writes);

    // name and banner for games that don't have them yet, newest first, a few per night
    const unnamed = await db
      .prepare('SELECT appid, added_at FROM steam_wishlist WHERE name IS NULL OR image IS NULL ORDER BY added_at DESC LIMIT ?')
      .bind(NAME_LOOKUPS_PER_RUN)
      .all<{ appid: number; added_at: string }>();
    const looked = await Promise.all(
      unnamed.results.map(async (r) => ({ ...r, details: await getAppDetails(r.appid).catch(() => null) }))
    );
    const nameWrites = looked
      .filter((r) => r.details)
      .map((r) => {
        touched.add(monthKey(new Date(r.added_at)));
        return db
          .prepare('UPDATE steam_wishlist SET name = ?, image = ? WHERE appid = ?')
          .bind(r.details!.name, r.details!.image, r.appid);
      });
    if (nameWrites.length) await db.batch(nameWrites);

    // redo every month that changed
    const summaries = await Promise.all(
      [...touched].map(async (month) => {
        const { start, end } = monthRange(month as MonthKey);
        const { results } = await db
          .prepare('SELECT appid, name, image, added_at FROM steam_wishlist WHERE added_at >= ? AND added_at < ?')
          .bind(start.toISOString(), end.toISOString())
          .all<WishlistRow>();
        return upsertSummary(db, month, 'wished', summarizeWished(results, wishlistUrl));
      })
    );
    await db.batch(summaries);
    return items.length;
  },
};
