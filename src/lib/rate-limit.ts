interface RateEntry {
  count: number;
  resetAt: number;
}

const globalRateMap = globalThis as unknown as {
  __enifilesRateLimit?: Map<string, RateEntry>;
};

const buckets = globalRateMap.__enifilesRateLimit ?? new Map<string, RateEntry>();
globalRateMap.__enifilesRateLimit = buckets;

export function checkRateLimit(
  identifier: string,
  limit = 60,
  windowMs = 60_000
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const current = buckets.get(identifier);

  if (!current || now > current.resetAt) {
    const entry: RateEntry = { count: 1, resetAt: now + windowMs };
    buckets.set(identifier, entry);
    return { allowed: true, remaining: limit - 1, resetAt: entry.resetAt };
  }

  if (current.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: current.resetAt };
  }

  current.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - current.count),
    resetAt: current.resetAt,
  };
}

export function getClientIp(request: Request): string {
  const cf = request.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return "127.0.0.1";
}
