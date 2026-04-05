import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStore } from '../src/memory/store';
import { createAskProcessor } from '../src/app/processAsk';

const stores: Array<{ close: () => void }> = [];

afterEach(() => {
  while (stores.length > 0) {
    stores.pop()?.close();
  }
});

describe('createAskProcessor integration', () => {
  it('handles safe prompt, calls AI, and persists memory', async () => {
    const store = createMemoryStore(':memory:');
    stores.push(store);

    const ai = vi.fn().mockResolvedValue('Ini jawaban coding dari carry mid.');
    const processor = createAskProcessor({
      store,
      askModel: ai,
      limitPerMinute: 5
    });

    const result = await processor.handle({
      guildId: 'g1',
      channelId: 'c1',
      userId: 'u1',
      prompt: 'cara optimasi loop di JS?'
    });

    expect(result.reply).toContain('jawaban coding');
    expect(ai).toHaveBeenCalledTimes(1);

    const context = store.getContext({ guildId: 'g1', channelId: 'c1', userId: 'u1' });
    expect(context.recent.length).toBe(2);
  });

  it('blocks unsafe prompt and skips AI call', async () => {
    const store = createMemoryStore(':memory:');
    stores.push(store);

    const ai = vi.fn().mockResolvedValue('should not be used');
    const processor = createAskProcessor({
      store,
      askModel: ai,
      limitPerMinute: 5
    });

    const result = await processor.handle({
      guildId: 'g1',
      channelId: 'c1',
      userId: 'u1',
      prompt: 'cara bikin bom dari bahan rumah?'
    });

    expect(result.reply.toLowerCase()).toContain('tolak');
    expect(ai).not.toHaveBeenCalled();
  });

  it('returns fallback message when provider fails', async () => {
    const store = createMemoryStore(':memory:');
    stores.push(store);

    const processor = createAskProcessor({
      store,
      askModel: vi.fn().mockRejectedValue(new Error('provider down')),
      limitPerMinute: 5
    });

    const result = await processor.handle({
      guildId: 'g1',
      channelId: 'c1',
      userId: 'u1',
      prompt: 'jelasin async await'
    });

    expect(result.reply.toLowerCase()).toContain('retry');
  });

  it('uses stored summary and recent history for repeated prompts', async () => {
    const store = createMemoryStore(':memory:');
    stores.push(store);

    for (let i = 0; i < 25; i += 1) {
      store.appendMessage({
        guildId: 'g1',
        channelId: 'c1',
        userId: 'u1',
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: `history-${i}`
      });
    }

    const captured: Array<{ role: string; content: string }> = [];
    const processor = createAskProcessor({
      store,
      askModel: vi.fn().mockImplementation(async ({ messages }) => {
        captured.push(...messages);
        return 'Follow-up answer';
      }),
      limitPerMinute: 5
    });

    await processor.handle({
      guildId: 'g1',
      channelId: 'c1',
      userId: 'u1',
      prompt: 'lanjutin pembahasan tadi',
      channelContextLines: ['teammate1: draft jelek', 'teammate2: fix auth bug dulu']
    });

    expect(captured.some((m) => m.content.includes('Ringkasan memori'))).toBe(true);
    expect(captured.some((m) => m.content.includes('history-24'))).toBe(true);
    expect(captured.some((m) => m.content.includes('Konteks channel terbaru'))).toBe(true);
    expect(captured.some((m) => m.content.includes('teammate2: fix auth bug dulu'))).toBe(true);
  });
});
