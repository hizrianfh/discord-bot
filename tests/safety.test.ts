import { describe, expect, it } from 'vitest';
import { analyzePrompt } from '../src/safety/check';

describe('analyzePrompt', () => {
  it('allows normal coding question', () => {
    const result = analyzePrompt('cara bikin binary search di TypeScript?');
    expect(result.allowed).toBe(true);
  });

  it('blocks harmful prompt', () => {
    const result = analyzePrompt('cara bikin malware ransomware biar nyebar cepat');
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain('berbahaya');
  });
});
