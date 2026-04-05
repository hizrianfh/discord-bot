import { describe, expect, it } from 'vitest';
import { createRateLimiter } from '../src/rateLimit/rateLimiter';

describe('createRateLimiter', () => {
  it('enforces 5 requests per minute and then resets', () => {
    let now = 1_000_000;
    const limiter = createRateLimiter({
      limitPerMinute: 5,
      nowMs: () => now
    });

    const key = 'guild:user';
    for (let i = 0; i < 5; i += 1) {
      expect(limiter.allow(key).allowed).toBe(true);
    }

    expect(limiter.allow(key).allowed).toBe(false);

    now += 60_001;
    expect(limiter.allow(key).allowed).toBe(true);
  });
});
