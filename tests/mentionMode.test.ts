import { describe, expect, it } from 'vitest';
import {
  buildChannelContextLines,
  buildNoPromptReply,
  extractMentionPrompt,
  splitDiscordReply
} from '../src/discord/bot';

describe('mention mode helpers', () => {
  it('extracts prompt from mention text', () => {
    const prompt = extractMentionPrompt('<@123456> tolong review code gua dong', '123456');
    expect(prompt).toBe('tolong review code gua dong');
  });

  it('returns null when message has no usable prompt after mention', () => {
    const prompt = extractMentionPrompt('<@123456>', '123456');
    expect(prompt).toBeNull();
  });

  it('formats channel context lines excluding empty messages', () => {
    const lines = buildChannelContextLines([
      { authorTag: 'user1', content: 'halo' },
      { authorTag: 'user2', content: '   ' },
      { authorTag: 'user3', content: 'bahas bug ya' }
    ]);

    expect(lines).toEqual(['user1: halo', 'user3: bahas bug ya']);
  });

  it('returns a guidance message when mention has no prompt', () => {
    const reply = buildNoPromptReply();
    expect(reply.toLowerCase()).toContain('mention');
    expect(reply.toLowerCase()).toContain('pertanyaan');
  });

  it('splits oversized response into safe Discord-sized chunks', () => {
    const text = `baris1\n${'x'.repeat(2500)}\nbaris3`;
    const chunks = splitDiscordReply(text);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((item) => item.length <= 1900)).toBe(true);
    expect(chunks.join('')).toContain('baris1');
    expect(chunks.join('')).toContain('baris3');
  });
});
