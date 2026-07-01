import { fetchFeed } from "./rss.js";
import { getNextFeedToFetch, markFeedFetched } from "../db/queries/feeds.js";
import { createPost } from "../db/queries/posts.js";

function parsePublishedDate(pubDate: string): Date | null {
  const date = new Date(pubDate);
  if (isNaN(date.getTime())) {
    return null;
  }
  return date;
}

export async function scrapeFeeds() {
  const feed = await getNextFeedToFetch();

  if (!feed) {
    console.log("No feeds to fetch");
    return;
  }

  console.log(`Fetching feed: ${feed.name}`);

  await markFeedFetched(feed.id);

  const rssFeed = await fetchFeed(feed.url);

  for (const item of rssFeed.channel.item) {
    const publishedAt = parsePublishedDate(item.pubDate);

    try {
      await createPost(
        item.title,
        item.link,
        item.description || null,
        publishedAt,
        feed.id
      );
    } catch (err) {
      // تجاهلي أي خطأ تكرار url مثلاً
      console.error(`Couldn't save post "${item.title}": ${(err as Error).message}`);
    }
  }
}