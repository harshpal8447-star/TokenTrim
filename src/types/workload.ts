export const PROVIDER_IDS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "open-weight",
] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export const TASK_TYPES = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multi_step",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export const MODEL_CATALOG_TIERS = ["flagship", "mid-tier", "smallest"] as const;
export type ModelCatalogTier = (typeof MODEL_CATALOG_TIERS)[number];

export const QUALITY_TIERS = ["frontier", "mid", "small"] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

export const INFERRED_FIELD_NAMES = [
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchShare",
] as const;

export type InferredFieldName = (typeof INFERRED_FIELD_NAMES)[number];

export const MONTHLY_SPEND_BANDS = [
  "under_1k",
  "1k_to_5k",
  "5k_to_25k",
  "25k_to_100k",
  "over_100k",
] as const;

export type MonthlySpendBand = (typeof MONTHLY_SPEND_BANDS)[number];

export interface ProviderMeta {
  id: ProviderId;
  name: string;
  shortName: string;
  pricingUrl: string;
}

export interface ModelSpec {
  id: string;
  provider: ProviderId;
  name: string;
  catalogTier: ModelCatalogTier;
  /** USD per 1,000,000 input tokens */
  inputPricePer1M: number;
  /** USD per 1,000,000 output tokens */
  outputPricePer1M: number;
  /** Whether prompt/prefix caching is supported on standard API */
  supportsCaching: boolean;
  /** USD per 1,000,000 cache-write input tokens (null if unsupported) */
  cacheWritePricePer1M: number | null;
  /** USD per 1,000,000 cache-read input tokens (null if unsupported) */
  cacheReadPricePer1M: number | null;
  /** Whether 24h asynchronous batch or off-peak 50% pricing is supported */
  supportsBatch: boolean;
  /** Fraction discount applied on batch-eligible spend (e.g., 0.50 = 50% off, 0 if unsupported) */
  batchDiscountRate: number;
  contextWindowTokens: number;
  /** Quality tier per task type, grounded in MODEL_TIERS.md */
  taskTiers: Record<TaskType, QualityTier>;
  /** Short trade-off description for the Top-3 Model Comparison table */
  tradeOffSummary: string;
  pricingUrl: string;
  checkedDate: string;
}

export interface WorkloadLineInput {
  id: string;
  name: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Share of input tokens that repeat as a shared prefix (0 to 1) */
  repeatedPrefixShare: number;
  /** Share of requests tolerant of 24-hour asynchronous batching (0 to 1) */
  batchShare: number;
  /** Optional list of fields inferred by Plain-English AI intake */
  inferredFields?: InferredFieldName[];
  /** Optional brief note explaining AI intake assumptions */
  assumptions?: string;
}

export interface LeverBreakdown {
  modelDowngrade: number;
  promptCaching: number;
  batchPricing: number;
  routingSplit: number;
  committedCapacity: number;
}

export interface ModelComparisonItem {
  modelId: string;
  modelName: string;
  provider: ProviderId;
  providerName: string;
  monthlyCost: number;
  savingsVsCurrent: number;
  savingsPct: number;
  qualityTier: QualityTier;
  qualityLabel: string;
  tradeOff: string;
  isRecommended: boolean;
  isCurrent: boolean;
}

export interface LineOptimizationResult {
  lineId: string;
  lineName: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  routedSmallModel: ModelSpec | null;
  baselineMonthlyCost: number;
  costAfterDowngrade: number;
  costAfterCaching: number;
  costAfterBatch: number;
  costAfterRouting: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPct: number;
  levers: LeverBreakdown;
  clampedPrefixShare: number;
  clampedBatchShare: number;
  recommendationReason: string;
  topAlternatives: ModelComparisonItem[];
}

export type CtaMode = "book_call" | "save_report" | "price_drop_alert";

export interface OptimizationAssumptions {
  cacheHitRate: number;
  routingSplitShare: number;
  committedCapacityRate: number;
  committedCapacityMinSpendUsd: number;
  pricingCheckedDate: string;
}

export interface OptimizationReport {
  lines: LineOptimizationResult[];
  currentMonthlySpend: number;
  postTechnicalOptimizationSpend: number;
  optimizedMonthlySpend: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPct: number;
  levers: LeverBreakdown;
  committedCapacityEligible: boolean;
  isAlreadyOptimized: boolean;
  ctaMode: CtaMode;
  topModels: ModelComparisonItem[];
  assumptions: OptimizationAssumptions;
}

/** Stored record shape in Supabase (includes private PII fields that MUST be stripped publicly) */
export interface StoredReportRecord {
  id: string;
  createdAt: string;
  email?: string | null;
  companyName?: string | null;
  role?: string | null;
  monthlySpendBand?: MonthlySpendBand | null;
  requesterIp?: string | null;
  workloads: WorkloadLineInput[];
  report: OptimizationReport;
}

/** Public-facing sanitized report for `/report/[id]` and `/api/og/[id]` — strictly zero PII */
export interface PublicReport {
  id: string;
  createdAt: string;
  workloads: Array<{
    id: string;
    name: string;
    provider: ProviderId;
    modelId: string;
    requestsPerMonth: number;
    avgInputTokens: number;
    avgOutputTokens: number;
    taskType: TaskType;
    qualityRequirement: QualityRequirement;
    repeatedPrefixShare: number;
    batchShare: number;
  }>;
  report: OptimizationReport;
}
