import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config';

const baseEnv: NodeJS.ProcessEnv = {
  DISCORD_TOKEN: 'discord-token',
  AI_BASE_URL: 'http://localhost:8317/v1',
  AI_API_KEY: 'api-key',
  AI_MODEL: 'gpt-5.4',
  DB_PATH: './bot.sqlite'
};

describe('loadConfig AI timeout', () => {
  it('uses default AI timeout when AI_TIMEOUT_MS is missing', () => {
    const config = loadConfig({ ...baseEnv });
    expect(config.AI_TIMEOUT_MS).toBe(120_000);
  });

  it('parses AI_TIMEOUT_MS from env', () => {
    const config = loadConfig({ ...baseEnv, AI_TIMEOUT_MS: '30000' });
    expect(config.AI_TIMEOUT_MS).toBe(30_000);
  });

  it('rejects non-numeric AI_TIMEOUT_MS', () => {
    expect(() => loadConfig({ ...baseEnv, AI_TIMEOUT_MS: 'abc' })).toThrow();
  });

  it('rejects non-positive AI_TIMEOUT_MS', () => {
    expect(() => loadConfig({ ...baseEnv, AI_TIMEOUT_MS: '0' })).toThrow();
  });
});
