# Gator 🐊

Gator is a multi-user CLI RSS feed aggregator built with TypeScript, Node.js, PostgreSQL, and Drizzle ORM. It lets multiple users on the same machine register, follow RSS feeds, and browse aggregated posts right from the terminal.

## Requirements

Before running Gator, make sure you have the following installed:

- [Node.js](https://nodejs.org/) (v18 or later recommended)
- [PostgreSQL](https://www.postgresql.org/download/) (running locally or accessible via a connection string)

## Installation

Clone the repo and install dependencies:

```bash
git clone https://github.com/<your-username>/gator.git
cd gator
npm install
```

## Configuration

Gator uses a JSON config file located at `~/.gatorconfig.json` in your home directory.

Create the file manually with your database connection string:

```json
{
  "db_url": "postgres://username:password@localhost:5432/gator?sslmode=disable"
}
```

> You don't need to add `current_user_name` — the app manages that automatically when you log in or register.

## Setting up the database

Run the migrations to set up the schema:

```bash
npx drizzle-kit generate
npx drizzle-kit migrate
```

## Running Gator

Use `npm run start` followed by a command and its arguments:

```bash
npm run start <command> [args...]
```

## Available Commands

| Command | Description |
|---|---|
| `register <name>` | Create a new user and log in as them |
| `login <name>` | Log in as an existing user |
| `reset` | Delete all users and data (careful!) |
| `users` | List all registered users |
| `addfeed <name> <url>` | Add a new RSS feed and follow it automatically |
| `feeds` | List all feeds in the database |
| `follow <url>` | Follow an existing feed |
| `following` | List the feeds the current user follows |
| `unfollow <url>` | Unfollow a feed |
| `agg <time_between_reqs>` | Start the long-running aggregator (e.g. `agg 1m`) |
| `browse [limit]` | Show the latest posts from feeds you follow (default limit: 2) |

## Example Usage

```bash
npm run start register kahya
npm run start addfeed "Hacker News RSS" "https://hnrss.org/newest"
npm run start agg 1m
```

In a separate terminal, while `agg` is running in the background:

```bash
npm run start browse 5
```

Stop the aggregator anytime with `Ctrl+C`.