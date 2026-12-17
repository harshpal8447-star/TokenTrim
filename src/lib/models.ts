import type {
  ModelSpec,
  ProviderId,
  ProviderMeta,
  QualityRequirement,
  QualityTier,
  TaskType,
} from "@/types/workload";

export const PRICING_CHECKED_DATE = "2026-12-17";

export const PROVIDERS: Record<ProviderId, ProviderMeta> = {
  openai: {
    id: "openai",
    name: "OpenAI",
    shortName: "OpenAI",
    pricingUrl: "https://openai.com/api/pricing/",
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic",
    shortName: "Anthropic",
    pricingUrl: "https://www.anthropic.com/pricing",
  },
  google: {
    id: "google",
    name: "Google Gemini",
    shortName: "Google",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  mistral: {
    id: "mistral",
    name: "Mistral AI",
    shortName: "Mistral",
    pricingUrl: "https://mistral.ai/pricing",
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    shortName: "DeepSeek",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  },
  "open-weight": {
    id: "open-weight",
    name: "Open-Weight Hosted (Groq/Together)",
    shortName: "Open-Weight",
    pricingUrl: "https://www.together.ai/pricing",
  },
};

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Chat / Support",
  classification_extraction: "Classification & Extraction",
  summarisation: "Summarisation",
  code_generation: "Code Generation",
  rag_qa: "RAG & Document Q&A",
  agentic_multi_step: "Agentic / Multi-Step",
};

export const QUALITY_REQUIREMENT_LABELS: Record<QualityRequirement, string> = {
  must_stay_frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest_that_works: "Cheapest that works",
};

export const QUALITY_TIER_LABELS: Record<QualityTier, string> = {
  frontier: "Frontier",
  mid: "Strong Mid-Tier",
  small: "Budget / High-Throughput",
};

/**
 * Complete LLM catalog as of December 2026 across all 6 providers.
 * Every provider includes Flagship, Mid-tier, and Smallest models
 * (Anthropic includes both Claude Fable 5.2 and Claude Opus 5.5 flagships).
 * All prices are USD per 1,000,000 tokens.
 */
export const MODEL_CATALOG: readonly ModelSpec[] = [
  // ── OpenAI (3 models) ─────────────────────────────────────────────────────
  {
    id: "openai:gpt-6-astra",
    provider: "openai",
    name: "GPT-6-Astra",
    catalogTier: "flagship",
    inputPricePer1M: 10.0,
    outputPricePer1M: 50.0,
    supportsCaching: true,
    cacheWritePricePer1M: 10.0,
    cacheReadPricePer1M: 1.0,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 1_000_000,
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multi_step: "frontier",
    },
    tradeOffSummary:
      "Peak general & agentic reasoning; highest token cost in catalog.",
    pricingUrl: "https://openai.com/api/pricing/",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "openai:gpt-6.1-sol",
    provider: "openai",
    name: "GPT-6.1-Sol",
    catalogTier: "mid-tier",
    inputPricePer1M: 2.0,
    outputPricePer1M: 10.0,
    supportsCaching: true,
    cacheWritePricePer1M: 2.0,
    cacheReadPricePer1M: 0.2,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 400_000,
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "mid",
      rag_qa: "frontier",
      agentic_multi_step: "mid",
    },
    tradeOffSummary:
      "Strong all-rounder with 90% cached-read discount; 5x cheaper than Astra.",
    pricingUrl: "https://openai.com/api/pricing/",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "openai:gpt-6-luna",
    provider: "openai",
    name: "GPT-6-Luna",
    catalogTier: "smallest",
    inputPricePer1M: 0.1,
    outputPricePer1M: 0.5,
    supportsCaching: true,
    cacheWritePricePer1M: 0.1,
    cacheReadPricePer1M: 0.01,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 200_000,
    taskTiers: {
      chat: "small",
      classification_extraction: "mid",
      summarisation: "mid",
      code_generation: "small",
      rag_qa: "small",
      agentic_multi_step: "small",
    },
    tradeOffSummary:
      "Ultra-low latency & structured JSON reliability; weaker on deep multi-step logic.",
    pricingUrl: "https://openai.com/api/pricing/",
    checkedDate: PRICING_CHECKED_DATE,
  },

  // ── Anthropic (4 models) ──────────────────────────────────────────────────
  {
    id: "anthropic:claude-fable-5.2",
    provider: "anthropic",
    name: "Claude Fable 5.2",
    catalogTier: "flagship",
    inputPricePer1M: 8.0,
    outputPricePer1M: 40.0,
    supportsCaching: true,
    cacheWritePricePer1M: 10.0,
    cacheReadPricePer1M: 0.8,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 1_000_000,
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multi_step: "frontier",
    },
    tradeOffSummary:
      "Top writing & complex agentic synthesis; premium cost with 1.25x cache-write surcharge.",
    pricingUrl: "https://www.anthropic.com/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "anthropic:claude-opus-5.5",
    provider: "anthropic",
    name: "Claude Opus 5.5",
    catalogTier: "flagship",
    inputPricePer1M: 4.0,
    outputPricePer1M: 20.0,
    supportsCaching: true,
    cacheWritePricePer1M: 5.0,
    cacheReadPricePer1M: 0.4,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 1_000_000,
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multi_step: "frontier",
    },
    tradeOffSummary:
      "Frontier coding & tool-use reliability at half the cost of Fable 5.2.",
    pricingUrl: "https://www.anthropic.com/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "anthropic:claude-sonnet-5.5",
    provider: "anthropic",
    name: "Claude Sonnet 5.5",
    catalogTier: "mid-tier",
    inputPricePer1M: 2.0,
    outputPricePer1M: 10.0,
    supportsCaching: true,
    cacheWritePricePer1M: 2.5,
    cacheReadPricePer1M: 0.2,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 1_000_000,
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multi_step: "mid",
    },
    tradeOffSummary:
      "Best-in-class enterprise coding & RAG workhorse; explicit cache breakpoints required.",
    pricingUrl: "https://www.anthropic.com/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "anthropic:claude-haiku-5.5",
    provider: "anthropic",
    name: "Claude Haiku 5.5",
    catalogTier: "smallest",
    inputPricePer1M: 0.1,
    outputPricePer1M: 0.5,
    supportsCaching: true,
    cacheWritePricePer1M: 0.125,
    cacheReadPricePer1M: 0.01,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 200_000,
    taskTiers: {
      chat: "mid",
      classification_extraction: "mid",
      summarisation: "mid",
      code_generation: "small",
      rag_qa: "mid",
      agentic_multi_step: "small",
    },
    tradeOffSummary:
      "Fast, crisp instruction-following for support chat & RAG; less suited for complex refactoring.",
    pricingUrl: "https://www.anthropic.com/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },

  // ── Google (3 models) ─────────────────────────────────────────────────────
  {
    id: "google:gemini-3.5-pro",
    provider: "google",
    name: "Gemini 3.5 Pro",
    catalogTier: "flagship",
    inputPricePer1M: 2.0,
    outputPricePer1M: 10.0,
    supportsCaching: true,
    cacheWritePricePer1M: 2.0,
    cacheReadPricePer1M: 0.2,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 2_000_000,
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multi_step: "frontier",
    },
    tradeOffSummary:
      "Frontier 2M context & strong agentic planning at mid-tier pricing.",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "google:gemini-3.5-flash",
    provider: "google",
    name: "Gemini 3.5 Flash",
    catalogTier: "mid-tier",
    inputPricePer1M: 1.5,
    outputPricePer1M: 7.5,
    supportsCaching: true,
    cacheWritePricePer1M: 1.5,
    cacheReadPricePer1M: 0.15,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 1_000_000,
    taskTiers: {
      chat: "mid",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "mid",
      rag_qa: "frontier",
      agentic_multi_step: "mid",
    },
    tradeOffSummary:
      "High throughput with 1M context window; priced close to Gemini 3.5 Pro.",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "google:gemini-3.5-flash-lite",
    provider: "google",
    name: "Gemini 3.5 Flash-Lite",
    catalogTier: "smallest",
    inputPricePer1M: 0.1,
    outputPricePer1M: 0.4,
    supportsCaching: true,
    cacheWritePricePer1M: 0.1,
    cacheReadPricePer1M: 0.01,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 1_000_000,
    taskTiers: {
      chat: "small",
      classification_extraction: "mid",
      summarisation: "small",
      code_generation: "small",
      rag_qa: "small",
      agentic_multi_step: "small",
    },
    tradeOffSummary:
      "Standout value for high-volume extraction & tagging; lower output cost than Luna/Haiku.",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },

  // ── Mistral (3 models) ────────────────────────────────────────────────────
  {
    id: "mistral:mistral-large-4",
    provider: "mistral",
    name: "Mistral Large 4",
    catalogTier: "flagship",
    inputPricePer1M: 0.7,
    outputPricePer1M: 2.1,
    supportsCaching: true,
    cacheWritePricePer1M: 0.7,
    cacheReadPricePer1M: 0.07,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 256_000,
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "mid",
      rag_qa: "frontier",
      agentic_multi_step: "mid",
    },
    tradeOffSummary:
      "Cheapest frontier-grade model for chat, RAG & summarisation; EU data residency option.",
    pricingUrl: "https://mistral.ai/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "mistral:mistral-small-4",
    provider: "mistral",
    name: "Mistral Small 4",
    catalogTier: "mid-tier",
    inputPricePer1M: 0.15,
    outputPricePer1M: 0.6,
    supportsCaching: true,
    cacheWritePricePer1M: 0.15,
    cacheReadPricePer1M: 0.015,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 128_000,
    taskTiers: {
      chat: "mid",
      classification_extraction: "mid",
      summarisation: "mid",
      code_generation: "small",
      rag_qa: "mid",
      agentic_multi_step: "small",
    },
    tradeOffSummary:
      "Balanced European mid-tier model with automatic prefix caching and low latency.",
    pricingUrl: "https://mistral.ai/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "mistral:ministral-3",
    provider: "mistral",
    name: "Ministral 3",
    catalogTier: "smallest",
    inputPricePer1M: 0.1,
    outputPricePer1M: 0.1,
    supportsCaching: true,
    cacheWritePricePer1M: 0.1,
    cacheReadPricePer1M: 0.01,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 128_000,
    taskTiers: {
      chat: "small",
      classification_extraction: "small",
      summarisation: "small",
      code_generation: "small",
      rag_qa: "small",
      agentic_multi_step: "small",
    },
    tradeOffSummary:
      "Flat $0.10/$0.10 pricing with full caching & batch support; best for simple pipelines.",
    pricingUrl: "https://mistral.ai/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },

  // ── DeepSeek (3 models: flagship, mid-tier, smallest) ─────────────────────
  {
    id: "deepseek:deepseek-v4-pro",
    provider: "deepseek",
    name: "DeepSeek-V4-Pro",
    catalogTier: "flagship",
    inputPricePer1M: 1.32,
    outputPricePer1M: 3.96,
    supportsCaching: true,
    cacheWritePricePer1M: 1.32,
    cacheReadPricePer1M: 0.044,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 1_000_000,
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarisation: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multi_step: "frontier",
    },
    tradeOffSummary:
      "Cheapest frontier model for coding & agents with 96.7% cache hit discount; verify data residency.",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "deepseek:deepseek-v4.1-flash",
    provider: "deepseek",
    name: "DeepSeek-V4.1-Flash",
    catalogTier: "mid-tier",
    inputPricePer1M: 0.3,
    outputPricePer1M: 1.2,
    supportsCaching: true,
    cacheWritePricePer1M: 0.3,
    cacheReadPricePer1M: 0.006,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 1_000_000,
    taskTiers: {
      chat: "mid",
      classification_extraction: "mid",
      summarisation: "mid",
      code_generation: "mid",
      rag_qa: "mid",
      agentic_multi_step: "mid",
    },
    tradeOffSummary:
      "Top price-performance for mid-tier code & agentic workflows; off-peak 50% discount window.",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "deepseek:deepseek-r1-distill-llama-8b",
    provider: "deepseek",
    name: "DeepSeek-R1-Distill-Llama-8B",
    catalogTier: "smallest",
    inputPricePer1M: 0.07,
    outputPricePer1M: 0.14,
    supportsCaching: false,
    cacheWritePricePer1M: null,
    cacheReadPricePer1M: null,
    supportsBatch: false,
    batchDiscountRate: 0,
    contextWindowTokens: 128_000,
    taskTiers: {
      chat: "small",
      classification_extraction: "small",
      summarisation: "small",
      code_generation: "small",
      rag_qa: "small",
      agentic_multi_step: "small",
    },
    tradeOffSummary:
      "Ultra-low base rate for distilled reasoning & tagging; hosted serverless lacks cache/batch discounts.",
    pricingUrl: "https://openrouter.ai/deepseek/deepseek-r1-distill-llama-8b",
    checkedDate: PRICING_CHECKED_DATE,
  },

  // ── Open-Weight Hosted (Groq/Together) (3 models) ─────────────────────────
  {
    id: "open-weight:llama-3.1-405b",
    provider: "open-weight",
    name: "Llama 3.1 405B",
    catalogTier: "flagship",
    inputPricePer1M: 2.66,
    outputPricePer1M: 2.66,
    supportsCaching: false,
    cacheWritePricePer1M: null,
    cacheReadPricePer1M: null,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 128_000,
    taskTiers: {
      chat: "mid",
      classification_extraction: "mid",
      summarisation: "mid",
      code_generation: "mid",
      rag_qa: "mid",
      agentic_multi_step: "small",
    },
    tradeOffSummary:
      "Open-weight control & symmetric output rate; no serverless prompt caching and pricier than Mistral Large 4.",
    pricingUrl: "https://www.together.ai/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "open-weight:llama-3.1-70b",
    provider: "open-weight",
    name: "Llama 3.1 70B",
    catalogTier: "mid-tier",
    inputPricePer1M: 0.59,
    outputPricePer1M: 0.59,
    supportsCaching: true,
    cacheWritePricePer1M: 0.59,
    cacheReadPricePer1M: 0.295,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 128_000,
    taskTiers: {
      chat: "mid",
      classification_extraction: "mid",
      summarisation: "mid",
      code_generation: "small",
      rag_qa: "mid",
      agentic_multi_step: "small",
    },
    tradeOffSummary:
      "Sub-second Groq/Together inference with symmetric I/O pricing; 50% cache read discount.",
    pricingUrl: "https://groq.com/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "open-weight:llama-3.1-8b",
    provider: "open-weight",
    name: "Llama 3.1 8B",
    catalogTier: "smallest",
    inputPricePer1M: 0.05,
    outputPricePer1M: 0.05,
    supportsCaching: true,
    cacheWritePricePer1M: 0.05,
    cacheReadPricePer1M: 0.025,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    contextWindowTokens: 128_000,
    taskTiers: {
      chat: "small",
      classification_extraction: "small",
      summarisation: "small",
      code_generation: "small",
      rag_qa: "small",
      agentic_multi_step: "small",
    },
    tradeOffSummary:
      "Lowest raw token cost in catalog ($0.05/$0.05); ideal for simple tagging, triage & routing splits.",
    pricingUrl: "https://groq.com/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
] as const;

const MODEL_BY_ID = new Map<string, ModelSpec>(
  MODEL_CATALOG.map((model) => [model.id, model]),
);

const TIER_RANK: Record<QualityTier, number> = {
  frontier: 3,
  mid: 2,
  small: 1,
};

export function getModelById(modelId: string): ModelSpec | undefined {
  return MODEL_BY_ID.get(modelId);
}

export function getModelsByProvider(provider: ProviderId): ModelSpec[] {
  return MODEL_CATALOG.filter((model) => model.provider === provider);
}

export function getMinQualityTier(requirement: QualityRequirement): QualityTier {
  switch (requirement) {
    case "must_stay_frontier":
      return "frontier";
    case "good_enough":
      return "mid";
    case "cheapest_that_works":
      return "small";
  }
}

export function modelMeetsQualityRequirement(
  model: ModelSpec,
  taskType: TaskType,
  requirement: QualityRequirement,
): boolean {
  const minTier = getMinQualityTier(requirement);
  return TIER_RANK[model.taskTiers[taskType]] >= TIER_RANK[minTier];
}

export function getEligibleModels(
  taskType: TaskType,
  requirement: QualityRequirement,
): ModelSpec[] {
  return MODEL_CATALOG.filter((model) =>
    modelMeetsQualityRequirement(model, taskType, requirement),
  );
}

export function getSmallRoutingCandidates(taskType: TaskType): ModelSpec[] {
  return MODEL_CATALOG.filter(
    (model) =>
      model.catalogTier === "smallest" &&
      modelMeetsQualityRequirement(model, taskType, "cheapest_that_works"),
  );
}

export function getQualityTierRank(tier: QualityTier): number {
  return TIER_RANK[tier];
}
