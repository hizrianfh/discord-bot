# dota.ai_bot (Discord Mention Bot)

A TypeScript Discord bot with a toxic Indonesian Dota 2 persona that answers coding questions.

The bot is **mention-based**:
- It replies only when explicitly mentioned (for example: `@dota.ai_bot jelasin async await`).
- It does not process regular chat messages that do not mention it.
- Slash commands are not used in runtime mode.

## Features

- Mention-only interaction in guild channels and threads
- OpenAI-compatible chat backend (`/v1/chat/completions`)
- Indonesian Dota-style coding persona prompt
- Safety filter for disallowed content
- Rate limiting per user per guild (default `5/min`)
- SQLite memory with rolling summary + recent history
- Channel context injection from latest messages (configurable)
- Automatic long-reply chunking to avoid Discord message length errors

## Tech Stack

- Node.js 22+
- TypeScript
- discord.js v14
- OpenAI Node SDK (OpenAI-compatible base URL)
- better-sqlite3
- Vitest
- Docker (optional)

## Project Structure

- `src/index.ts`: app bootstrap
- `src/discord/bot.ts`: mention handling, prompt extraction, reply chunking
- `src/app/processAsk.ts`: safety, rate limit, memory, model request pipeline
- `src/ai/client.ts`: OpenAI-compatible API client
- `src/memory/store.ts`: SQLite schema and memory store
- `src/persona/prompt.ts`: system prompt/persona
- `src/safety/check.ts`: safety keyword checks
- `src/scripts/registerCommands.ts`: optional guild slash-command cleanup (sets commands to empty)

## Environment Variables

Copy `.env.example` to `.env` and fill values.

| Variable | Required | Description |
|---|---|---|
| `DISCORD_TOKEN` | Yes | Bot token from Discord Developer Portal -> Bot |
| `AI_BASE_URL` | Yes | OpenAI-compatible base URL (example: `https://api.openai.com/v1`) |
| `AI_API_KEY` | Yes | API key for your model provider |
| `AI_MODEL` | Yes | Model name sent to chat completions |
| `AI_TIMEOUT_MS` | No | Timeout for each model request in milliseconds (default `120000`) |
| `DB_PATH` | Yes | SQLite file path (example: `./bot.sqlite`) |
| `RATE_LIMIT_PER_MIN` | No | Per-user request limit per minute (default `5`) |
| `CHANNEL_CONTEXT_MESSAGES` | No | Number of latest channel messages to include (0-100, default `20`) |
| `DISCORD_CLIENT_ID` | Optional runtime | Needed only if you run `pnpm register:commands` |
| `DISCORD_GUILD_ID` | Optional runtime | Needed only if you run `pnpm register:commands` |

## Discord Setup (First Time)

### 1. Create App and Bot

1. Open Discord Developer Portal.
2. Create a new application.
3. Go to **Bot** tab and click **Add Bot**.
4. Copy the bot token into `.env` as `DISCORD_TOKEN`.

### 2. Enable Required Intent

In Developer Portal -> **Bot** -> **Privileged Gateway Intents**:
- Enable **Message Content Intent**

Without this, bot startup fails with `Used disallowed intents`.

### 3. Invite Bot to Server

1. Developer Portal -> **OAuth2** -> **URL Generator**
2. Scopes: `bot` (and optionally `applications.commands`)
3. Invite bot to your server

### 4. Channel/Thread Permissions

Give bot role access to channels where you want mention replies:

- `View Channel`
- `Read Message History`
- `Send Messages`
- `Send Messages in Threads` (important for forum threads)

For forum/private thread usage, the bot may also need to be added as a thread member by Discord UI rules.

## Local Development

```bash
pnpm install
cp .env.example .env
# edit .env
pnpm dev
```

Expected startup log:

```json
{"event":"discord_ready","mode":"mention-only",...}
```

## Usage

Mention bot in a message:

```text
@dota.ai_bot jelasin closure di JavaScript dengan contoh sederhana
```

If mention contains no question, bot returns a usage hint.

## Optional: Clear Old Slash Commands

This project runs in mention-only mode. If your guild still shows old `/ask` commands from previous versions:

```bash
pnpm register:commands
```

This script updates guild commands to an empty list.

## Run with Docker

Build image:

```bash
docker build -t dota-ai-bot .
```

Run container:

```bash
docker run --rm \
  --env-file .env \
  -v "$(pwd)/bot.sqlite:/app/bot.sqlite" \
  dota-ai-bot
```

Notes:
- The Docker image uses `node:22-alpine`.
- Native dependencies for `better-sqlite3` are compiled in build stage.

## Tests and Build

Run tests:

```bash
pnpm test
```

Build TypeScript:

```bash
pnpm build
```

## Behavior Details

Request flow when mentioned:

1. Parse mention message and extract prompt text
2. Collect latest channel messages (`CHANNEL_CONTEXT_MESSAGES`)
3. Apply safety check
4. Apply rate limit (`RATE_LIMIT_PER_MIN`)
5. Load memory summary + recent user history from SQLite
6. Send prompt to OpenAI-compatible model
7. Store user + assistant messages in SQLite
8. Reply in chunked messages if response is long

## Troubleshooting

### Bot starts but does not reply

- Confirm message includes a real mention (autocomplete `@botname`)
- Confirm bot has channel/thread permissions
- Confirm thread allows bot access
- Check terminal logs for `mention_ask_error`

### Cannot mention bot in thread/forum

- Bot might not have thread access or thread membership
- Enable `Send Messages in Threads`
- In restricted/private thread, add bot as member

### `Used disallowed intents`

Enable **Message Content Intent** in Developer Portal -> Bot tab, then restart bot.

### `Invalid Form Body content[BASE_TYPE_MAX_LENGTH]`

The bot now chunks long replies automatically. If this appears again, pull latest code and restart.

### AI endpoint connection errors

Verify `AI_BASE_URL`, tunnel/proxy status, and API key.
Common endpoint for OpenAI: `https://api.openai.com/v1`

## Security Notes

- Never commit `.env` or bot token.
- Rotate token if leaked.
- Safety filter in this project is keyword-based and should be hardened for production use.

## License

No license file is included yet. Add one before public distribution.
