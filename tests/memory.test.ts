import { afterEach, describe, expect, it } from 'vitest';
import { createMemoryStore } from '../src/memory/store';

const stores: Array<{ close: () => void }> = [];

afterEach(() => {
  while (stores.length > 0) {
    stores.pop()?.close();
  }
});

describe('createMemoryStore', () => {
  it('keeps last 20 messages and updates summary when overflowing', () => {
    const store = createMemoryStore(':memory:');
    stores.push(store);

    const key = { guildId: 'g1', channelId: 'c1', userId: 'u1' };

    for (let i = 0; i < 25; i += 1) {
      store.appendMessage({ ...key, role: i % 2 === 0 ? 'user' : 'assistant', content: `msg-${i}` });
    }

    const context = store.getContext(key);
    expect(context.recent.length).toBe(20);
    expect(context.recent[0]?.content).toBe('msg-5');
    expect(context.summary.length).toBeGreaterThan(0);
    expect(context.summary).toContain('msg-0');
  });
});
