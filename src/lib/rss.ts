import { XMLParser } from "fast-xml-parser";

export type RSSItem = {
  title: string;
  link: string;
  description: string;
  pubDate: string;
};

export type RSSFeed = {
  channel: {
    title: string;
    link: string;
    description: string;
    item: RSSItem[];
  };
};

export async function fetchFeed(feedURL: string): Promise<RSSFeed> {
  const res = await fetch(feedURL, {
    headers: {
      "User-Agent": "gator",
    },
  });

  const xml = await res.text();

  const parser = new XMLParser({
    processEntities: false,
  });

  const data = parser.parse(xml);

  const channel = data?.rss?.channel;

  if (!channel) {
    throw new Error("Invalid RSS feed");
  }

  const itemsRaw = channel.item;

  let items: RSSItem[] = [];

  if (Array.isArray(itemsRaw)) {
    items = itemsRaw;
  } else if (itemsRaw) {
    items = [itemsRaw];
  }

  const parsedItems: RSSItem[] = items
    .map((item: any) => {
      if (!item.title || !item.link || !item.description || !item.pubDate) {
        return null;
      }

      return {
        title: item.title,
        link: item.link,
        description: item.description,
        pubDate: item.pubDate,
      };
    })
    .filter(Boolean) as RSSItem[];

  return {
    channel: {
      title: channel.title,
      link: channel.link,
      description: channel.description,
      item: parsedItems,
    },
  };
}