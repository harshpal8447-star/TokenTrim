/**
 * Server-side abuse protection utilities for TokenTrim API routes:
 * 1. Sliding-window per-IP rate limiter (bounded memory).
 * 2. Hard daily spend cap tracker (strictly <= $5.00/day UTC) for the LLM intake key.
 */

export const HARD_MAX_DAILY_SPEND_USD = 5.0;
export const DEFAULT_INTAKE_RATE_LIMIT_MAX = 10;
export const DEFAULT_INTAKE_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour

const MAX_TRACKED_KEYS = 10_000;

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
  ) {}

  consume(key: string, nowMs = Date.now()): RateLimitResult {
    this.pruneIfNeeded(nowMs);

    const windowStart = nowMs - this.windowMs;
    const existing = this.buckets.get(key) ?? [];
    const active = existing.filter((ts) => ts > windowStart);

    if (active.length >= this.maxRequests) {
      const oldestActive = active[0] ?? nowMs;
      const resetAt = oldestActive + this.windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - nowMs) / 1000));
      this.buckets.set(key, active);
      return {
        allowed: false,
        limit: this.maxRequests,
        remaining: 0,
        resetAt,
        retryAfterSeconds,
      };
    }

    active.push(nowMs);
    this.buckets.set(key, active);

    const resetAt = active[0] + this.windowMs;
    return {
      allowed: true,
      limit: this.maxRequests,
      remaining: Math.max(0, this.maxRequests - active.length),
      resetAt,
      retryAfterSeconds: 0,
    };
  }

  reset(): void {
    this.buckets.clear();
  }

  private pruneIfNeeded(nowMs: number): void {
    if (this.buckets.size < MAX_TRACKED_KEYS) return;
    const windowStart = nowMs - this.windowMs;
    for (const [k, timestamps] of this.buckets.entries()) {
      const active = timestamps.filter((ts) => ts > windowStart);
      if (active.length === 0) {
        this.buckets.delete(k);
      } else {
        this.buckets.set(k, active);
      }
    }
    // Hard eviction fallback if map is still saturated
    if (this.buckets.size >= MAX_TRACKED_KEYS) {
      const firstKey = this.buckets.keys().next().value;
      if (firstKey !== undefined) {
        this.buckets.delete(firstKey);
      }
    }
  }
}

export interface SpendBudgetCheck {
  allowed: boolean;
  dateUtc: string;
  spentUsd: number;
  capUsd: number;
  remainingUsd: number;
}

function getUtcDateKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/**
 * Tracks estimated server-side daily LLM API spend in UTC and enforces a hard
 * ceiling that can never exceed $5.00/day regardless of environment settings.
 */
export class DailySpendTracker {
  private dateUtc: string;
  private spentUsd = 0;

  constructor(configuredCapUsd = HARD_MAX_DAILY_SPEND_USD, nowMs = Date.now()) {
    this.dateUtc = getUtcDateKey(nowMs);
    this.capUsd = DailySpendTracker.clampCap(configuredCapUsd);
  }

  private capUsd: number;

  static clampCap(rawCap: number): number {
    if (!Number.isFinite(rawCap) || rawCap <= 0) {
      return HARD_MAX_DAILY_SPEND_USD;
    }
    return Math.min(HARD_MAX_DAILY_SPEND_USD, rawCap);
  }

  private rollDateIfNeeded(nowMs: number): void {
    const today = getUtcDateKey(nowMs);
    if (today !== this.dateUtc) {
      this.dateUtc = today;
      this.spentUsd = 0;
    }
  }

  canAfford(estimatedRequestCostUsd: number, nowMs = Date.now()): SpendBudgetCheck {
    this.rollDateIfNeeded(nowMs);
    const safeEstimate = Math.max(0, estimatedRequestCostUsd);
    const remainingUsd = Math.max(0, this.capUsd - this.spentUsd);
    const allowed = this.spentUsd + safeEstimate <= this.capUsd + 1e-9;

    return {
      allowed,
      dateUtc: this.dateUtc,
      spentUsd: Math.round(this.spentUsd * 1_000_000) / 1_000_000,
      capUsd: this.capUsd,
      remainingUsd: Math.round(remainingUsd * 1_000_000) / 1_000_000,
    };
  }

  recordSpend(costUsd: number, nowMs = Date.now()): SpendBudgetCheck {
    this.rollDateIfNeeded(nowMs);
    if (Number.isFinite(costUsd) && costUsd > 0) {
      this.spentUsd += costUsd;
    }
    const remainingUsd = Math.max(0, this.capUsd - this.spentUsd);
    return {
      allowed: this.spentUsd < this.capUsd,
      dateUtc: this.dateUtc,
      spentUsd: Math.round(this.spentUsd * 1_000_000) / 1_000_000,
      capUsd: this.capUsd,
      remainingUsd: Math.round(remainingUsd * 1_000_000) / 1_000_000,
    };
  }

  getSnapshot(nowMs = Date.now()): SpendBudgetCheck {
    return this.canAfford(0, nowMs);
  }

  reset(configuredCapUsd?: number, nowMs = Date.now()): void {
    this.dateUtc = getUtcDateKey(nowMs);
    this.spentUsd = 0;
    if (configuredCapUsd !== undefined) {
      this.capUsd = DailySpendTracker.clampCap(configuredCapUsd);
    }
  }
}

export function extractClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  return "127.0.0.1";
}

function parseConfiguredDailyCap(): number {
  const raw = process.env.INTAKE_DAILY_SPEND_CAP_USD;
  if (!raw) return HARD_MAX_DAILY_SPEND_USD;
  const parsed = Number(raw);
  return DailySpendTracker.clampCap(parsed);
}

export const DEFAULT_REPORT_RATE_LIMIT_MAX = 15;
export const DEFAULT_REPORT_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour

// Module-level singletons reused across requests on Node.js / Vercel Fluid Compute
export const intakeRateLimiter = new SlidingWindowRateLimiter(
  DEFAULT_INTAKE_RATE_LIMIT_MAX,
  DEFAULT_INTAKE_RATE_LIMIT_WINDOW_MS,
);

export const reportSaveRateLimiter = new SlidingWindowRateLimiter(
  DEFAULT_REPORT_RATE_LIMIT_MAX,
  DEFAULT_REPORT_RATE_LIMIT_WINDOW_MS,
);

export const intakeSpendTracker = new DailySpendTracker(
  parseConfiguredDailyCap(),
);
