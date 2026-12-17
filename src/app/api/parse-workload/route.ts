import { NextResponse } from "next/server";
import {
  extractClientIp,
  intakeRateLimiter,
  intakeSpendTracker,
} from "@/lib/abuse-protection";
import {
  callIntakeLlm,
  DEFAULT_LLM_TIMEOUT_MS,
  ESTIMATED_INTAKE_REQUEST_COST_USD,
  resolveIntakeLlmConfig,
} from "@/lib/llm-intake";
import {
  parseLlmIntakeOutput,
  PlainEnglishRequestSchema,
} from "@/lib/schemas";

const MAX_RAW_BODY_BYTES = 8_192;

function jsonError(
  status: number,
  errorCode: string,
  message: string,
  extraHeaders?: Record<string, string>,
) {
  return NextResponse.json(
    {
      ok: false,
      fallbackToManual: true,
      errorCode,
      message,
    },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...extraHeaders,
      },
    },
  );
}

export async function POST(request: Request) {
  // 1. Read & bound raw body size before JSON parsing
  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return jsonError(
      400,
      "INVALID_REQUEST",
      "Could not read request body. Please use the manual form below.",
    );
  }

  if (rawBody.length > MAX_RAW_BODY_BYTES) {
    return jsonError(
      400,
      "INPUT_TOO_LONG",
      "Description exceeds the 1,000-character limit. Shorten your text or use the manual form below.",
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return jsonError(
      400,
      "INVALID_JSON",
      "Request must be valid JSON containing a plain-English workload description.",
    );
  }

  // 2. Enforce 1,000-character max length and minimum description length via Zod
  const inputValidation = PlainEnglishRequestSchema.safeParse(parsedBody);
  if (!inputValidation.success) {
    const firstMessage =
      inputValidation.error.issues[0]?.message ??
      "Invalid workload description.";
    return jsonError(400, "INVALID_INPUT", firstMessage);
  }

  // 3. Enforce per-IP rate limiting (10 requests/hour per IP)
  const clientIp = extractClientIp(request);
  const rateCheck = intakeRateLimiter.consume(clientIp);
  if (!rateCheck.allowed) {
    return jsonError(
      429,
      "RATE_LIMITED",
      `Too many AI extraction requests from this network (limit ${rateCheck.limit}/hour). Please fill or edit your workload manually below.`,
      {
        "Retry-After": String(rateCheck.retryAfterSeconds),
        "X-RateLimit-Limit": String(rateCheck.limit),
        "X-RateLimit-Remaining": "0",
      },
    );
  }

  // 4. Enforce hard daily spend cap (<= $5.00/day UTC) BEFORE making any LLM call
  const budgetCheck = intakeSpendTracker.canAfford(
    ESTIMATED_INTAKE_REQUEST_COST_USD,
  );
  if (!budgetCheck.allowed) {
    return jsonError(
      429,
      "DAILY_CAP_REACHED",
      `Daily AI intake limit ($${budgetCheck.capUsd.toFixed(2)}/day) has been reached. Please fill or edit your workload manually below.`,
      {
        "X-RateLimit-Limit": String(rateCheck.limit),
        "X-RateLimit-Remaining": String(rateCheck.remaining),
      },
    );
  }

  // 5. Verify server-side API key is configured
  const llmConfig = resolveIntakeLlmConfig();
  if (!llmConfig) {
    return jsonError(
      503,
      "AI_UNAVAILABLE",
      "AI intake is currently unavailable on this deployment. Please fill or edit your workload manually below.",
    );
  }

  // 6. Call server-side LLM with strict 12s timeout and record spend
  const llmResult = await callIntakeLlm(inputValidation.data.text, {
    timeoutMs: DEFAULT_LLM_TIMEOUT_MS,
    config: llmConfig,
  });

  if (llmResult.estimatedCostUsd > 0) {
    intakeSpendTracker.recordSpend(llmResult.estimatedCostUsd);
  }

  if (!llmResult.ok) {
    const status =
      llmResult.errorCode === "LLM_TIMEOUT"
        ? 504
        : llmResult.errorCode === "AI_UNAVAILABLE"
          ? 503
          : 502;
    return jsonError(status, llmResult.errorCode, llmResult.message);
  }

  // 7. Strictly validate LLM output against Zod schema
  const validated = parseLlmIntakeOutput(llmResult.rawText);
  if (!validated.ok) {
    return jsonError(422, validated.errorCode, validated.message);
  }

  return NextResponse.json(
    {
      ok: true,
      workloads: validated.workloads,
      summary: validated.summary,
      remainingRequests: rateCheck.remaining,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-RateLimit-Limit": String(rateCheck.limit),
        "X-RateLimit-Remaining": String(rateCheck.remaining),
      },
    },
  );
}
