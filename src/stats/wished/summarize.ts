/*
  how i'd build this: the number is how many games i added to my steam
  wishlist that month, counted by the date steam says i added each one.
  a game i later removed still counts for the month i added it. the
  flyover card shows the newest add.
*/
import type { Summary } from '../../collectors/summary';
import { headerImage } from '../../lib/steam';

export interface WishlistRow {
  appid: number;
  name: string | null;
  image?: string | null;
  added_at: string;
}

// wishlistUrl: my public wishlist, which the card links to
export function summarizeWished(adds: WishlistRow[], wishlistUrl: string | null = null): Summary {
  const newest = [...adds].sort((a, b) => b.added_at.localeCompare(a.added_at))[0];
  return {
    value: adds.length,
    status: 'ready',
    note: null,
    highlight: newest
      ? {
          kicker: 'Newest wishlist add',
          title: newest.name ?? 'A game on Steam',
          sub: `Added ${new Date(newest.added_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' })}`,
          meta: 'Steam wishlist',
          image: newest.image ?? headerImage(newest.appid),
          url: wishlistUrl,
        }
      : null,
  };
}
