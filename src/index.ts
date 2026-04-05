import 'dotenv/config';
import { createOpenAIAskModel } from './ai/client';
import { createAskProcessor } from './app/processAsk';
import { loadConfig } from './config';
import { startDiscordBot } from './discord/bot';
import { logEvent } from './logger';
import { createMemoryStore } from './memory/store';

async function main(): Promise<void> {
  const config = loadConfig();
  const store = createMemoryStore(config.DB_PATH);

  const askModel = createOpenAIAskModel({
    baseURL: config.AI_BASE_URL,
    apiKey: config.AI_API_KEY,
    model: config.AI_MODEL,
    timeoutMs: config.AI_TIMEOUT_MS
  });

  const processor = createAskProcessor({
    store,
    askModel,
    limitPerMinute: config.RATE_LIMIT_PER_MIN
  });

  await startDiscordBot({
    token: config.DISCORD_TOKEN,
    processor,
    channelContextMessages: config.CHANNEL_CONTEXT_MESSAGES
  });
}

main().catch((error) => {
  logEvent('startup_failed', {
    error: error instanceof Error ? error.message : 'unknown'
  });
  process.exit(1);
});
