import { INTAKE_SYSTEM_PROMPT } from "@/lib/intake-prompt";

export const DEFAULT_LLM_TIMEOUT_MS = 12_000;

/**
 * Conservative pre-flight spend reservation per intake request ($0.005).
 * Actual calls on Gemini Flash or GPT-4o-mini typically cost ~$0.0005-$0.0015.
 */
export const ESTIMATED_INTAKE_REQUEST_COST_USD = 0.005;

export type IntakeLlmProvider = "gemini" | "openai";

export interface ActiveLlmConfig {
  provider: IntakeLlmProvider;
  apiKey: string;
  model: string;
}

export interface LlmCallSuccess {
  ok: true;
  provider: IntakeLlmProvider;
  model: string;
  rawText: string;
  estimatedCostUsd: number;
}

export interface LlmCallFailure {
  ok: false;
  errorCode: "AI_UNAVAILABLE" | "LLM_TIMEOUT" | "LLM_UPSTREAM_ERROR";
  message: string;
  estimatedCostUsd: number;
}

export type LlmCallResult = LlmCallSuccess | LlmCallFailure;

/**
 * Resolves the server-side LLM configuration strictly from environment variables.
 * Supports GEMINI_API_KEY (defaulting to gemini-2.5-flash) or OPENAI_API_KEY
 * (defaulting to gpt-4o-mini), plus an explicit INTAKE_LLM_DISABLED kill-switch.
 */
export function resolveIntakeLlmConfig(): ActiveLlmConfig | null {
  if (process.env.INTAKE_LLM_DISABLED === "true") {
    return null;
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    return {
      provider: "gemini",
      apiKey: geminiKey,
      model: process.env.INTAKE_LLM_MODEL?.trim() || "gemini-2.5-flash",
    };
  }

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    return {
      provider: "openai",
      apiKey: openaiKey,
      model: process.env.INTAKE_LLM_MODEL?.trim() || "gpt-4o-mini",
    };
  }

  return null;
}

function estimateTokenCostUsd(
  provider: IntakeLlmProvider,
  promptTokens: number,
  completionTokens: number,
): number {
  // Conservative unit rates per 1M tokens for small intake models
  const inputRatePer1M = provider === "gemini" ? 0.3 : 0.15;
  const outputRatePer1M = provider === "gemini" ? 2.5 : 0.6;
  const cost =
    (promptTokens * inputRatePer1M + completionTokens * outputRatePer1M) /
    1_000_000;
  return Math.max(0.0001, Math.round(cost * 1_000_000) / 1_000_000);
}

async function callGeminiIntake(
  config: ActiveLlmConfig,
  userText: string,
  signal: AbortSignal,
): Promise<LlmCallResult> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.model,
  )}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: INTAKE_SYSTEM_PROMPT }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: userText }],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
        maxOutputTokens: 1400,
      },
    }),
  });

  if (!response.ok) {
    return {
      ok: false,
      errorCode: "LLM_UPSTREAM_ERROR",
      message: `AI provider returned status ${response.status}. Please enter your workload manually below.`,
      estimatedCostUsd: 0.0005,
    };
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
    };
  };

  const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  const promptTokens = payload.usageMetadata?.promptTokenCount ?? 1200;
  const completionTokens = payload.usageMetadata?.candidatesTokenCount ?? 500;

  return {
    ok: true,
    provider: "gemini",
    model: config.model,
    rawText,
    estimatedCostUsd: estimateTokenCostUsd(
      "gemini",
      promptTokens,
      completionTokens,
    ),
  };
}

async function callOpenAiIntake(
  config: ActiveLlmConfig,
  userText: string,
  signal: AbortSignal,
): Promise<LlmCallResult> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    signal,
    body: JSON.stringify({
      model: config.model,
      temperature: 0.1,
      max_tokens: 1400,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: INTAKE_SYSTEM_PROMPT },
        { role: "user", content: userText },
      ],
    }),
  });

  if (!response.ok) {
    return {
      ok: false,
      errorCode: "LLM_UPSTREAM_ERROR",
      message: `AI provider returned status ${response.status}. Please enter your workload manually below.`,
      estimatedCostUsd: 0.0005,
    };
  }

  const payload = (await response.json()) as {
    choices?: Array<{
      message?: { content?: string | null };
    }>;
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
    };
  };

  const rawText = payload.choices?.[0]?.message?.content ?? "";
  const promptTokens = payload.usage?.prompt_tokens ?? 1200;
  const completionTokens = payload.usage?.completion_tokens ?? 500;

  return {
    ok: true,
    provider: "openai",
    model: config.model,
    rawText,
    estimatedCostUsd: estimateTokenCostUsd(
      "openai",
      promptTokens,
      completionTokens,
    ),
  };
}

/**
 * Invokes the configured server-side LLM with a strict timeout.
 * Never throws; returns structured failure objects for smooth manual fallback.
 */
export async function callIntakeLlm(
  userText: string,
  options: { timeoutMs?: number; config?: ActiveLlmConfig | null } = {},
): Promise<LlmCallResult> {
  const config =
    options.config !== undefined ? options.config : resolveIntakeLlmConfig();

  if (!config) {
    return {
      ok: false,
      errorCode: "AI_UNAVAILABLE",
      message:
        "AI intake is currently turned off on this deployment. Please fill or edit your workload manually below.",
      estimatedCostUsd: 0,
    };
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_LLM_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    if (config.provider === "gemini") {
      return await callGeminiIntake(config, userText, controller.signal);
    }
    return await callOpenAiIntake(config, userText, controller.signal);
  } catch (error) {
    const isAbort =
      error instanceof Error &&
      (error.name === "AbortError" ||
        error.message.toLowerCase().includes("abort"));

    if (isAbort) {
      return {
        ok: false,
        errorCode: "LLM_TIMEOUT",
        message:
          "AI extraction timed out after 12 seconds. Please fill or edit your workload manually below.",
        estimatedCostUsd: ESTIMATED_INTAKE_REQUEST_COST_USD,
      };
    }

    return {
      ok: false,
      errorCode: "LLM_UPSTREAM_ERROR",
      message:
        "Could not reach the AI parser right now. Please fill or edit your workload manually below.",
      estimatedCostUsd: 0,
    };
  } finally {
    clearTimeout(timer);
  }
}
