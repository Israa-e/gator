import { readConfig, setUser } from "./config.js";
import { getUserByName, createUser, resetUsers, getUsers } from "./db/queries/users.js";
import { fetchFeed } from "./lib/rss.js";
import { feeds, users } from "./db/schema.js";
import { createFeed, getFeeds, getFeedByUrl } from "./db/queries/feeds.js";
import { createFeedFollow, getFeedFollowsForUser } from "./db/queries/feedFollows.js";
import { deleteFeedFollow } from "./db/queries/feedFollows.js";
import { scrapeFeeds } from "./lib/scraper.js";
import { parseDuration, formatDuration } from "./lib/duration.js";
import { getPostsForUser } from "./db/queries/posts.js";





type Feed = typeof feeds.$inferSelect;
type User = typeof users.$inferSelect;
type UserCommandHandler = (
  cmdName: string,
  user: User,
  ...args: string[]
) => Promise<void>;

type CommandsRegistry = {
  [key: string]: CommandHandler;
};
type CommandHandler = (cmdName: string, ...args: string[]) => Promise<void>;

function printFeed(feed: Feed, user: User) {
  console.log("Feed created!");
  console.log(`Name: ${feed.name}`);
  console.log(`URL: ${feed.url}`);
  console.log(`User: ${user.name}`);

}


async function handlerBrowse(cmdName: string, user: User, ...args: string[]) {
  const limitStr = args[0];
  const limit = limitStr ? parseInt(limitStr, 10) : 2;

  if (isNaN(limit) || limit <= 0) {
    throw new Error("limit must be a positive number");
  }

  const userPosts = await getPostsForUser(user.id, limit);

  for (const post of userPosts) {
    console.log(`* ${post.title}`);
    console.log(`  ${post.url}`);
    if (post.publishedAt) {
      console.log(`  Published: ${post.publishedAt.toISOString()}`);
    }
    console.log("---");
  }
}
async function handlerUnfollow(cmdName: string, user: User, ...args: string[]) {
  const url = args[0];

  if (!url) {
    throw new Error("url is required");
  }

  const feed = await getFeedByUrl(url);
  if (!feed) {
    throw new Error("feed not found");
  }

  await deleteFeedFollow(user.id, feed.id);

  console.log(`Unfollowed: ${feed.name}`);
}
async function handlerFollow(cmdName: string, ...args: string[]) {
  const url = args[0];

  if (!url) {
    throw new Error("url is required");
  }

  const config = readConfig();
  const username = config.currentUserName;

  if (!username) {
    throw new Error("no user logged in");
  }

  const user = await getUserByName(username);
  if (!user) {
    throw new Error("user not found");
  }

  const feed = await getFeedByUrl(url);
  if (!feed) {
    throw new Error("feed not found");
  }

  const feedFollow = await createFeedFollow(user.id, feed.id);

  console.log(`Feed: ${feedFollow.feedName}`);
  console.log(`User: ${feedFollow.userName}`);
}

async function handlerFollowing(cmdName: string, ...args: string[]) {
  const config = readConfig();
  const username = config.currentUserName;

  if (!username) {
    throw new Error("no user logged in");
  }

  const user = await getUserByName(username);
  if (!user) {
    throw new Error("user not found");
  }

  const feedFollows = await getFeedFollowsForUser(user.id);

  for (const ff of feedFollows) {
    console.log(ff.feedName);
  }
}
async function handlerFeeds(cmdName: string, ...args: string[]) {
  const allFeeds = await getFeeds();

  for (const feed of allFeeds) {
    console.log(`Name: ${feed.name}`);
    console.log(`URL: ${feed.url}`);
    console.log(`User: ${feed.userName}`);
    console.log("---");
  }
}

async function handlerAddFeed(cmdName: string, ...args: string[]) {
  const [name, url] = args;

  if (!name || !url) {
    throw new Error("name and url are required");
  }

  const config = readConfig();
  const username = config.currentUserName;

  if (!username) {
    throw new Error("no user logged in");
  }

  const user = await getUserByName(username);
  if (!user) {
    throw new Error("user not found");
  }

  const feed = await createFeed(name, url, user.id);

  printFeed(feed, user);

  const feedFollow = await createFeedFollow(user.id, feed.id);

  console.log(`Feed: ${feedFollow.feedName}`);
  console.log(`User: ${feedFollow.userName}`);
}
async function handlerLogin(cmdName: string, ...args: string[]) {
  const username = args[0];

  if (!username) {
    throw new Error("username is required");
  }

  const user = await getUserByName(username);

  if (!user) {
    throw new Error("user does not exist");
  }

  setUser(username);
  console.log(username);
}
async function handlerReset(cmdName: string, ...args: string[]) {
  await resetUsers();
  console.log("Database reset.");
}

async function handlerRegister(cmdName: string, ...args: string[]) {
  const name = args[0];

  if (!name) {
    throw new Error("username is required");
  }

  const existing = await getUserByName(name);

  if (existing) {
    throw new Error("user already exists");
  }

  const user = await createUser(name);

  setUser(name);

  console.log(name);
}
function middlewareLoggedIn(handler: UserCommandHandler): CommandHandler {
  return async (cmdName: string, ...args: string[]) => {
    const config = readConfig();
    const username = config.currentUserName;

    if (!username) {
      throw new Error("no user logged in");
    }

    const user = await getUserByName(username);

    if (!user) {
      throw new Error("user not found");
    }

    return handler(cmdName, user, ...args);
  };
}
async function handlerUsers(cmdName: string, ...args: string[]) {
  const config = readConfig();
  const currentUser = config.currentUserName;

  const allUsers = await getUsers();

  for (const user of allUsers) {
    if (user.name === currentUser) {
      console.log(`* ${user.name} (current)`);
    } else {
      console.log(`* ${user.name}`);
    }
  }
}
function registerCommand(
  registry: CommandsRegistry,
  cmdName: string,
  handler: CommandHandler
) {
  registry[cmdName] = handler;
}
async function handlerAgg(cmdName: string, ...args: string[]) {
  const timeBetweenReqsStr = args[0];

  if (!timeBetweenReqsStr) {
    throw new Error("time_between_reqs is required");
  }

  const timeBetweenReqs = parseDuration(timeBetweenReqsStr);

  console.log(`Collecting feeds every ${formatDuration(timeBetweenReqs)}`);

  scrapeFeeds().catch(handleError);

  const interval = setInterval(() => {
    scrapeFeeds().catch(handleError);
  }, timeBetweenReqs);

  await new Promise<void>((resolve) => {
    process.on("SIGINT", () => {
      console.log("Shutting down feed aggregator...");
      clearInterval(interval);
      resolve();
    });
  });
}

function handleError(err: unknown) {
  if (err instanceof Error) {
    console.error(`Error scraping feeds: ${err.message}`);
  } else {
    console.error("Unknown error scraping feeds");
  }
}
async function runCommand(
  registry: CommandsRegistry,
  cmdName: string,
  ...args: string[]
) {
  const cmd = registry[cmdName];

  if (!cmd) {
    throw new Error(`unknown command: ${cmdName}`);
  }

  await cmd(cmdName, ...args);
}
async function main() {
  const registry: CommandsRegistry = {};

  registerCommand(registry, "login", handlerLogin);
  registerCommand(registry, "register", handlerRegister);
  registerCommand(registry, "reset", handlerReset);
  registerCommand(registry, "users", handlerUsers);
  registerCommand(registry, "agg", handlerAgg);
  registerCommand(registry, "addfeed", handlerAddFeed);
  registerCommand(registry, "feeds", handlerFeeds);
  registerCommand(registry, "follow", handlerFollow);
  registerCommand(registry, "following", handlerFollowing);
  registerCommand(registry, "browse", middlewareLoggedIn(handlerBrowse));
  registerCommand(
    registry,
    "unfollow",
    middlewareLoggedIn(handlerUnfollow)
  );
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.error("not enough arguments provided");
    process.exit(1);
  }

  const cmdName = args[0];
  const cmdArgs = args.slice(1);

  try {
    await runCommand(registry, cmdName, ...cmdArgs);
    process.exit(0);
  } catch (err: any) {
    console.error(err.message);
    process.exit(1);
  }
}
main();