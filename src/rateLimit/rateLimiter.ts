export type RateLimitOutcome = {
  allowed: boolean;
  retryAfterMs?: number;
};

export type RateLimiter = {
  allow: (key: string) => RateLimitOutcome;
};

export function createRateLimiter(input: {
  limitPerMinute: number;
  nowMs?: () => number;
}): RateLimiter {
  const nowMs = input.nowMs ?? Date.now;
  const windowMs = 60_000;
  const buckets = new Map<string, number[]>();

  return {
    allow(key: string): RateLimitOutcome {
      const now = nowMs();
      const cutoff = now - windowMs;
      const bucket = buckets.get(key) ?? [];
      const recent = bucket.filter((ts) => ts > cutoff);

      if (recent.length >= input.limitPerMinute) {
        const oldest = recent[0] ?? now;
        return {
          allowed: false,
          retryAfterMs: Math.max(0, windowMs - (now - oldest))
        };
      }

      recent.push(now);
      buckets.set(key, recent);
      return { allowed: true };
    }
  };
}
