import { z } from 'zod';

const registerSchema = z.object({
  DISCORD_TOKEN: z.string().min(1),
  DISCORD_CLIENT_ID: z.string().min(1),
  DISCORD_GUILD_ID: z.string().min(1)
});

const runtimeSchema = z.object({
  DISCORD_TOKEN: z.string().min(1),
  AI_BASE_URL: z.string().url(),
  AI_API_KEY: z.string().min(1),
  AI_MODEL: z.string().min(1),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(120000),
  DB_PATH: z.string().min(1),
  RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(5),
  CHANNEL_CONTEXT_MESSAGES: z.coerce.number().int().min(0).max(100).default(20)
});

export type BotConfig = z.infer<typeof runtimeSchema>;
export type RegisterConfig = z.infer<typeof registerSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): BotConfig {
  return runtimeSchema.parse(env);
}

export function loadRegisterConfig(env: NodeJS.ProcessEnv = process.env): RegisterConfig {
  return registerSchema.parse(env);
}
