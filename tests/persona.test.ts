import { describe, expect, it } from 'vitest';
import { buildSystemPrompt } from '../src/persona/prompt';

describe('buildSystemPrompt', () => {
  it('injects toxic dota coder persona and safety constraints', () => {
    const prompt = buildSystemPrompt();

    expect(prompt).toContain('Dota 2');
    expect(prompt).toContain('Bahasa Indonesia');
    expect(prompt).toContain('coding');
    expect(prompt).toContain('Tolak permintaan berbahaya');
  });
});
