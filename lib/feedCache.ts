import { unstable_cache, revalidateTag } from 'next/cache';

// Short-lived cache for the feeds every visitor sees (homepage "Latest" and "Trending"). The database is asked at most once per
// FEED_TTL seconds for each language and filter, however many people load the page. Any change to a post calls invalidateFeeds(),
// so a new, edited, published or deleted post shows up on the next page load instead of after the timer.
export const FEED_TAG = 'feed';
export const FEED_TTL = 45; // seconds (a 30-60 second window)

export function cachedFeed<A extends unknown[], R>(name: string, query: (...args: A) => Promise<R>) {
  return unstable_cache(
    // Round-trip through JSON so a cache hit and a cache miss return identical shapes (dates as ISO strings).
    async (...args: A) => JSON.parse(JSON.stringify(await query(...args))) as R,
    ['feed', name], { revalidate: FEED_TTL, tags: [FEED_TAG] });
}
/** Call after anything that creates, edits, publishes, withdraws or deletes a post (or renames a category). */
export const invalidateFeeds = () => revalidateTag(FEED_TAG);
