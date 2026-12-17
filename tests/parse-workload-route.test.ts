import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/parse-workload/route";
import {
  DailySpendTracker,
  HARD_MAX_DAILY_SPEND_USD,
  SlidingWindowRateLimiter,
  intakeRateLimiter,
  intakeSpendTracker,
} from "@/lib/abuse-protection";
import { MAX_PLAIN_ENGLISH_CHARS } from "@/lib/schemas";

const VALID_DESCRIPTION =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

const VALID_LLM_JSON = JSON.stringify({
  summary: "Extracted 2 workloads: support chat and nightly ticket tagging.",
  workloads: [
    {
      name: "Customer Support Bot",
      provider: "openai",
      modelId: "openai:gpt-6-astra",
      requestsPerMonth: 40_000,
      avgInputTokens: 2_200,
      avgOutputTokens: 450,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.65,
      batchShare: 0,
      inferredFields: ["modelId", "avgInputTokens", "avgOutputTokens", "repeatedPrefixShare"],
      assumptions: "Mapped GPT-4-class to GPT-6-Astra and assumed 65% repeated system prompt.",
    },
    {
      name: "Nightly Ticket Tagging",
      provider: "openai",
      modelId: "openai:gpt-6.1-sol",
      requestsPerMonth: 200_000,
      avgInputTokens: 600,
      avgOutputTokens: 60,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.3,
      batchShare: 1,
      inferredFields: ["provider", "modelId", "avgInputTokens", "batchShare"],
      assumptions: "Nightly job allows 100% 24h async batch execution.",
    },
  ],
});

function makeRequest(body: unknown, ip = "198.51.100.10"): Request {
  return new Request("http://localhost:3000/api/parse-workload", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("Abuse protection primitives", () => {
  it("enforces per-IP sliding window rate limits and resets after the window expires", () => {
    const limiter = new SlidingWindowRateLimiter(3, 60_000);
    const t0 = 1_700_000_000_000;

    expect(limiter.consume("10.0.0.1", t0).allowed).toBe(true);
    expect(limiter.consume("10.0.0.1", t0 + 1_000).allowed).toBe(true);
    expect(limiter.consume("10.0.0.1", t0 + 2_000).allowed).toBe(true);

    const blocked = limiter.consume("10.0.0.1", t0 + 3_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Distinct IP is unaffected
    expect(limiter.consume("10.0.0.2", t0 + 3_000).allowed).toBe(true);

    // Window expiry allows requests again
    expect(limiter.consume("10.0.0.1", t0 + 61_000).allowed).toBe(true);
  });

  it("enforces the hard <= $5.00/day spend cap even when configured higher and resets on UTC midnight", () => {
    const day1 = Date.parse("2026-12-17T12:00:00.000Z");
    const day2 = Date.parse("2026-12-18T00:01:00.000Z");

    // Attempt to misconfigure cap to $50 -> strictly clamped to $5.00
    const tracker = new DailySpendTracker(50, day1);
    expect(tracker.getSnapshot(day1).capUsd).toBe(HARD_MAX_DAILY_SPEND_USD);

    tracker.recordSpend(4.996, day1);
    expect(tracker.canAfford(0.005, day1).allowed).toBe(false);

    // Rolls over cleanly at UTC midnight
    const nextDayBudget = tracker.canAfford(0.005, day2);
    expect(nextDayBudget.allowed).toBe(true);
    expect(nextDayBudget.spentUsd).toBe(0);
  });
});

describe("POST /api/parse-workload route handler", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    intakeRateLimiter.reset();
    intakeSpendTracker.reset(HARD_MAX_DAILY_SPEND_USD);
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.INTAKE_LLM_MODEL;
    delete process.env.INTAKE_LLM_DISABLED;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("rejects descriptions exceeding 1,000 characters with 400 and manual-fallback flag", async () => {
    const overLimit = "x".repeat(MAX_PLAIN_ENGLISH_CHARS + 1);
    const res = await POST(makeRequest({ text: overLimit }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.ok).toBe(false);
    expect(data.fallbackToManual).toBe(true);
  });

  it("returns 503 graceful manual fallback when no server-side LLM API key is configured", async () => {
    const res = await POST(makeRequest({ text: VALID_DESCRIPTION }));
    const data = await res.json();

    expect(res.status).toBe(503);
    expect(data.ok).toBe(false);
    expect(data.fallbackToManual).toBe(true);
    expect(data.errorCode).toBe("AI_UNAVAILABLE");
  });

  it("extracts and validates workloads with inferredFields preserved when LLM succeeds", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: VALID_LLM_JSON }] } }],
          usageMetadata: { promptTokenCount: 950, candidatesTokenCount: 320 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const res = await POST(makeRequest({ text: VALID_DESCRIPTION }));
    const data = await res.json();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(data.workloads).toHaveLength(2);
    expect(data.workloads[0].inferredFields).toContain("modelId");
    expect(data.workloads[1].batchShare).toBe(1);
    expect(intakeSpendTracker.getSnapshot().spentUsd).toBeGreaterThan(0);
  });

  it("falls back cleanly with 422 when LLM returns malformed JSON or invalid schema", async () => {
    process.env.OPENAI_API_KEY = "test-openai-key";
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "{ malformed json output" } }],
          usage: { prompt_tokens: 800, completion_tokens: 100 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const res = await POST(makeRequest({ text: VALID_DESCRIPTION }));
    const data = await res.json();

    expect(res.status).toBe(422);
    expect(data.ok).toBe(false);
    expect(data.fallbackToManual).toBe(true);
    expect(data.errorCode).toBe("MALFORMED_JSON");
  });

  it("enforces per-IP rate limiting (10 requests/hour) and returns 429 with Retry-After", async () => {
    const ip = "203.0.113.77";
    for (let i = 0; i < 10; i++) {
      const res = await POST(makeRequest({ text: VALID_DESCRIPTION }, ip));
      // No API key -> 503, still consumes rate-limit budget
      expect(res.status).toBe(503);
    }

    const eleventh = await POST(makeRequest({ text: VALID_DESCRIPTION }, ip));
    const data = await eleventh.json();

    expect(eleventh.status).toBe(429);
    expect(eleventh.headers.get("Retry-After")).toBeTruthy();
    expect(data.ok).toBe(false);
    expect(data.fallbackToManual).toBe(true);
    expect(data.errorCode).toBe("RATE_LIMITED");
  });

  it("blocks LLM calls and returns 429 DAILY_CAP_REACHED once the $5/day cap is exhausted", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    intakeSpendTracker.recordSpend(5.0);

    const fetchMock = vi.spyOn(globalThis, "fetch");
    const res = await POST(makeRequest({ text: VALID_DESCRIPTION }, "198.51.100.99"));
    const data = await res.json();

    expect(res.status).toBe(429);
    expect(data.ok).toBe(false);
    expect(data.fallbackToManual).toBe(true);
    expect(data.errorCode).toBe("DAILY_CAP_REACHED");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 504 with manual fallback when the upstream LLM request times out", async () => {
    process.env.OPENAI_API_KEY = "test-openai-key";
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
      Object.assign(new Error("The operation was aborted"), {
        name: "AbortError",
      }),
    );

    const res = await POST(makeRequest({ text: VALID_DESCRIPTION }, "198.51.100.55"));
    const data = await res.json();

    expect(res.status).toBe(504);
    expect(data.ok).toBe(false);
    expect(data.fallbackToManual).toBe(true);
    expect(data.errorCode).toBe("LLM_TIMEOUT");
  });
});
