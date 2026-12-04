/*
  how i'd build this: letterboxd's rss feed is xml, and workers have no
  DOMParser, so each <item> is read with small regexes. that's fine here
  because the feed's shape is fixed and we only want a handful of tags.

  from scratch you'd do exactly this, or pull in an xml library. reviews
  and plain diary entries share the feed; a review's guid starts with
  "letterboxd-review" and its description holds the text, while a plain
  entry's description just says "Watched on ...".
*/
import type { Watch } from './summarize';

const tag = (item: string, name: string) => {
  const match = item.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return match ? match[1].replace(/^<!\[CDATA\[|\]\]>$/g, '').trim() : null;
};

const decode = (text: string) =>
  text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));

export function parseFeed(xml: string): (Watch & { tmdb_id: string | null })[] {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];

  return items.flatMap((item) => {
    const watched = tag(item, 'letterboxd:watchedDate');
    const title = tag(item, 'letterboxd:filmTitle');
    // lists also show up in the feed; they have no watched date, so skip them
    if (!watched || !title) return [];

    const description = tag(item, 'description') ?? '';
    const isReview = (tag(item, 'guid') ?? '').startsWith('letterboxd-review');
    const review = isReview
      ? decode(
          description
            .replace(/<img[^>]*>/g, '')
            .replace(/<\/p>\s*<p>/g, '\n')
            .replace(/<[^>]+>/g, '')
        ).trim() || null
      : null;
    const rating = tag(item, 'letterboxd:memberRating');
    const year = tag(item, 'letterboxd:filmYear');

    return [
      {
        watched_date: watched,
        title: decode(title),
        year: year ? Number(year) : null,
        rating: rating ? Number(rating) : null,
        rewatch: tag(item, 'letterboxd:rewatch') === 'Yes' ? 1 : 0,
        review,
        poster: description.match(/<img src="([^"]+)"/)?.[1] ?? null,
        link: tag(item, 'link'),
        tmdb_id: tag(item, 'tmdb:movieId'),
      },
    ];
  });
}
