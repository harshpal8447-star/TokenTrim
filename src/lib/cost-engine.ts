import {
  getEligibleModels,
  getModelById,
  getQualityTierRank,
  getSmallRoutingCandidates,
  PRICING_CHECKED_DATE,
  PROVIDERS,
  QUALITY_REQUIREMENT_LABELS,
  QUALITY_TIER_LABELS,
  TASK_TYPE_LABELS,
} from "@/lib/models";
import type {
  CtaMode,
  LeverBreakdown,
  LineOptimizationResult,
  ModelComparisonItem,
  ModelSpec,
  OptimizationReport,
  WorkloadLineInput,
} from "@/types/workload";

/** Assumed prompt cache hit rate on the repeated prefix share (85%) */
export const CACHE_HIT_RATE = 0.85;

/** Assumed share of classification/extraction traffic routed to a small model (30%) */
export const ROUTING_SPLIT_SHARE = 0.3;

/** Meterline committed capacity discount applied on post-optimization spend (20%) */
export const COMMITTED_CAPACITY_DISCOUNT_RATE = 0.2;

/**
 * Minimum post-technical-optimization monthly spend ($250/mo = $3k/yr) required
 * to qualify for Meterline's 20% committed-capacity enterprise discount.
 * Below this floor we report $0 committed capacity savings so small,
 * already-optimized stacks never receive fabricated savings.
 */
export const COMMITTED_CAPACITY_MIN_SPEND_USD = 250;

/** Thresholds governing conditional Results page CTAs */
export const BOOK_CALL_SAVINGS_THRESHOLD_USD = 1000;
export const LOW_SAVINGS_THRESHOLD_USD = 50;

export interface OptimizeOptions {
  /** Override whether Meterline committed capacity discount is evaluated (default true) */
  includeCommittedCapacity?: boolean;
}

/** Defensively clamps any share ratio to [0, 1]; treats non-finite values as 0 */
export function clampUnitInterval(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/** Rounds currency cleanly to 6 decimal places to eliminate IEEE-754 noise while preserving exact lever sums */
function roundPrecision(value: number): number {
  if (!Number.isFinite(value) || Math.abs(value) < 1e-12) return 0;
  return Math.round(value * 1_000_000) / 1_000_000;
}

/** Validates numeric fields so negative tokens or negative request counts are strictly rejected */
export function assertValidWorkloadMetrics(line: WorkloadLineInput): void {
  if (!Number.isFinite(line.requestsPerMonth) || line.requestsPerMonth < 0) {
    throw new RangeError(
      `Workload "${line.name}": requestsPerMonth must be a finite number >= 0 (received ${line.requestsPerMonth})`,
    );
  }
  if (!Number.isFinite(line.avgInputTokens) || line.avgInputTokens < 0) {
    throw new RangeError(
      `Workload "${line.name}": avgInputTokens must be a finite number >= 0 (received ${line.avgInputTokens})`,
    );
  }
  if (!Number.isFinite(line.avgOutputTokens) || line.avgOutputTokens < 0) {
    throw new RangeError(
      `Workload "${line.name}": avgOutputTokens must be a finite number >= 0 (received ${line.avgOutputTokens})`,
    );
  }
}

/**
 * Baseline formula:
 * Current cost = Requests * (Input * PriceIn + Output * PriceOut) / 1,000,000
 */
export function calculateMonthlyTokenCost(
  model: Pick<ModelSpec, "inputPricePer1M" | "outputPricePer1M">,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): number {
  if (requestsPerMonth <= 0 || (avgInputTokens <= 0 && avgOutputTokens <= 0)) {
    return 0;
  }
  const inputCost = (requestsPerMonth * avgInputTokens * model.inputPricePer1M) / 1_000_000;
  const outputCost = (requestsPerMonth * avgOutputTokens * model.outputPricePer1M) / 1_000_000;
  return inputCost + outputCost;
}

/**
 * Prompt caching savings on a specific active model (85% cache hit rate on repeatedPrefixShare of input tokens).
 * Returns 0 if model does not support caching or prefixShare === 0.
 */
export function calculatePromptCachingSavings(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  prefixShare: number,
): number {
  const clampedPrefix = clampUnitInterval(prefixShare);
  if (
    !model.supportsCaching ||
    model.cacheReadPricePer1M === null ||
    model.cacheWritePricePer1M === null ||
    clampedPrefix <= 0 ||
    requestsPerMonth <= 0 ||
    avgInputTokens <= 0
  ) {
    return 0;
  }

  const blendedPrefixPricePer1M =
    (1 - CACHE_HIT_RATE) * model.cacheWritePricePer1M +
    CACHE_HIT_RATE * model.cacheReadPricePer1M;
  const netUnitSavingsPer1M = Math.max(
    0,
    model.inputPricePer1M - blendedPrefixPricePer1M,
  );
  return (requestsPerMonth * avgInputTokens * clampedPrefix * netUnitSavingsPer1M) / 1_000_000;
}

/**
 * Batch pricing savings applied sequentially to post-caching cost on the active model.
 * Returns 0 if model does not support batch pricing or batchShare === 0.
 */
export function calculateBatchPricingSavings(
  model: ModelSpec,
  costAfterCaching: number,
  batchShare: number,
): number {
  const clampedBatch = clampUnitInterval(batchShare);
  if (
    !model.supportsBatch ||
    model.batchDiscountRate <= 0 ||
    clampedBatch <= 0 ||
    costAfterCaching <= 0
  ) {
    return 0;
  }
  return costAfterCaching * clampedBatch * model.batchDiscountRate;
}

/**
 * Computes effective monthly cost of a candidate model after its own eligible caching & batching.
 */
function calculateEffectiveModelCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  prefixShare: number,
  batchShare: number,
): number {
  const base = calculateMonthlyTokenCost(
    model,
    requestsPerMonth,
    avgInputTokens,
    avgOutputTokens,
  );
  const cachingSavings = calculatePromptCachingSavings(
    model,
    requestsPerMonth,
    avgInputTokens,
    prefixShare,
  );
  const afterCaching = Math.max(0, base - cachingSavings);
  const batchSavings = calculateBatchPricingSavings(model, afterCaching, batchShare);
  return Math.max(0, afterCaching - batchSavings);
}

function buildRecommendationReason(params: {
  line: WorkloadLineInput;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  routedSmallModel: ModelSpec | null;
  levers: LeverBreakdown;
  baselineCost: number;
}): string {
  const { line, currentModel, recommendedModel, routedSmallModel, levers, baselineCost } =
    params;
  const taskLabel = TASK_TYPE_LABELS[line.taskType].toLowerCase();
  const qualityLabel = QUALITY_REQUIREMENT_LABELS[line.qualityRequirement].toLowerCase();

  if (baselineCost === 0) {
    return `No active monthly token volume configured for ${line.name}; add request volume to calculate savings.`;
  }

  const extraLevers: string[] = [];
  if (levers.promptCaching > 0) extraLevers.push("prompt caching");
  if (levers.batchPricing > 0) extraLevers.push("batch pricing");
  if (levers.routingSplit > 0 && routedSmallModel) {
    extraLevers.push(`30% routing to ${routedSmallModel.name}`);
  }

  const switched = recommendedModel.id !== currentModel.id;

  if (switched) {
    if (extraLevers.length > 0) {
      return `Switching from ${currentModel.name} to ${recommendedModel.name} meets your "${qualityLabel}" target for ${taskLabel}, while ${formatList(extraLevers)} cut recurring token costs further.`;
    }
    return `Switching from ${currentModel.name} to ${recommendedModel.name} meets your "${qualityLabel}" requirement for ${taskLabel} at a much lower per-token rate.`;
  }

  if (extraLevers.length > 0) {
    return `Keeping ${currentModel.name} preserves exact output quality while ${formatList(extraLevers)} capture immediate savings without switching models.`;
  }

  return `${currentModel.name} is already the most cost-effective eligible model for your "${qualityLabel}" ${taskLabel} workload with no additional caching or batch savings available.`;
}

function formatList(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function buildTopAlternatives(params: {
  line: WorkloadLineInput;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  baselineCost: number;
  clampedPrefixShare: number;
  clampedBatchShare: number;
}): ModelComparisonItem[] {
  const {
    line,
    currentModel,
    recommendedModel,
    baselineCost,
    clampedPrefixShare,
    clampedBatchShare,
  } = params;

  const eligible = getEligibleModels(line.taskType, line.qualityRequirement);
  const candidatePool = eligible.some((m) => m.id === recommendedModel.id)
    ? eligible
    : [recommendedModel, ...eligible];

  const scored = candidatePool.map((model) => {
    const monthlyCost = calculateEffectiveModelCost(
      model,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens,
      clampedPrefixShare,
      clampedBatchShare,
    );
    const savingsVsCurrent = Math.max(0, baselineCost - monthlyCost);
    const savingsPct =
      baselineCost > 0 ? (savingsVsCurrent / baselineCost) * 100 : 0;
    const tier = model.taskTiers[line.taskType];
    return {
      model,
      item: {
        modelId: model.id,
        modelName: model.name,
        provider: model.provider,
        providerName: PROVIDERS[model.provider].shortName,
        monthlyCost: roundPrecision(monthlyCost),
        savingsVsCurrent: roundPrecision(savingsVsCurrent),
        savingsPct: roundPrecision(savingsPct),
        qualityTier: tier,
        qualityLabel: QUALITY_TIER_LABELS[tier],
        tradeOff: model.tradeOffSummary,
        isRecommended: model.id === recommendedModel.id,
        isCurrent: model.id === currentModel.id,
      } satisfies ModelComparisonItem,
    };
  });

  scored.sort((a, b) => {
    if (Math.abs(a.item.monthlyCost - b.item.monthlyCost) > 1e-9) {
      return a.item.monthlyCost - b.item.monthlyCost;
    }
    const tierDiff =
      getQualityTierRank(b.item.qualityTier) -
      getQualityTierRank(a.item.qualityTier);
    if (tierDiff !== 0) return tierDiff;
    return a.item.modelName.localeCompare(b.item.modelName);
  });

  const top3 = scored.slice(0, 3).map((entry) => entry.item);

  // Guarantee recommendedModel appears in Top 3 if a tie or edge case pushed it to #4
  if (!top3.some((m) => m.isRecommended)) {
    const rec = scored.find((entry) => entry.item.isRecommended);
    if (rec) {
      top3[top3.length - 1] = rec.item;
    }
  }

  return top3;
}

/**
 * Evaluates a single workload line through Steps 0–4 (Baseline -> Model Downgrade
 * -> Prompt Caching -> Batch Pricing -> Routing Split). Step 5 (Committed Capacity)
 * is applied at the portfolio level inside `optimizeWorkloads` so the minimum
 * commitment floor is evaluated honestly across total company spend.
 */
function optimizeSingleLineTechnical(line: WorkloadLineInput): LineOptimizationResult {
  assertValidWorkloadMetrics(line);

  const currentModel = getModelById(line.modelId);
  if (!currentModel) {
    throw new Error(`Unknown modelId "${line.modelId}" in workload "${line.name}"`);
  }

  const clampedPrefixShare = clampUnitInterval(line.repeatedPrefixShare);
  const clampedBatchShare = clampUnitInterval(line.batchShare);

  // Step 0: Baseline monthly spend on current model
  const baselineMonthlyCost = calculateMonthlyTokenCost(
    currentModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  );

  // Zero-volume fast path
  if (baselineMonthlyCost === 0) {
    const emptyLevers: LeverBreakdown = {
      modelDowngrade: 0,
      promptCaching: 0,
      batchPricing: 0,
      routingSplit: 0,
      committedCapacity: 0,
    };
    return {
      lineId: line.id,
      lineName: line.name,
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      requestsPerMonth: line.requestsPerMonth,
      avgInputTokens: line.avgInputTokens,
      avgOutputTokens: line.avgOutputTokens,
      currentModel,
      recommendedModel: currentModel,
      routedSmallModel: null,
      baselineMonthlyCost: 0,
      costAfterDowngrade: 0,
      costAfterCaching: 0,
      costAfterBatch: 0,
      costAfterRouting: 0,
      optimizedMonthlyCost: 0,
      monthlySavings: 0,
      annualSavings: 0,
      savingsPct: 0,
      levers: emptyLevers,
      clampedPrefixShare,
      clampedBatchShare,
      recommendationReason: buildRecommendationReason({
        line,
        currentModel,
        recommendedModel: currentModel,
        routedSmallModel: null,
        levers: emptyLevers,
        baselineCost: 0,
      }),
      topAlternatives: buildTopAlternatives({
        line,
        currentModel,
        recommendedModel: currentModel,
        baselineCost: 0,
        clampedPrefixShare,
        clampedBatchShare,
      }),
    };
  }

  // Step 1: Model Downgrade (cheapest eligible model meeting quality requirement; never upgrade cost)
  const eligibleModels = getEligibleModels(line.taskType, line.qualityRequirement);
  let activeModel: ModelSpec = currentModel;
  let costAfterDowngrade = baselineMonthlyCost;

  const sortedCandidates = [...eligibleModels].sort((a, b) => {
    const costA = calculateMonthlyTokenCost(
      a,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens,
    );
    const costB = calculateMonthlyTokenCost(
      b,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens,
    );
    if (Math.abs(costA - costB) > 1e-9) return costA - costB;
    const tierDiff =
      getQualityTierRank(b.taskTiers[line.taskType]) -
      getQualityTierRank(a.taskTiers[line.taskType]);
    if (tierDiff !== 0) return tierDiff;
    return a.id.localeCompare(b.id);
  });

  const cheapestEligible = sortedCandidates[0];
  if (cheapestEligible) {
    const cheapestCost = calculateMonthlyTokenCost(
      cheapestEligible,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens,
    );
    if (cheapestCost < baselineMonthlyCost) {
      activeModel = cheapestEligible;
      costAfterDowngrade = cheapestCost;
    }
  }
  const modelDowngradeSavings = Math.max(0, baselineMonthlyCost - costAfterDowngrade);

  // Step 2: Prompt Caching — applied STRICTLY on activeModel (anti-double-counting)
  const promptCachingSavings = calculatePromptCachingSavings(
    activeModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    clampedPrefixShare,
  );
  const costAfterCaching = Math.max(0, costAfterDowngrade - promptCachingSavings);

  // Step 3: Batch Pricing — applied STRICTLY on post-caching cost of activeModel
  const batchPricingSavings = calculateBatchPricingSavings(
    activeModel,
    costAfterCaching,
    clampedBatchShare,
  );
  const costAfterBatch = Math.max(0, costAfterCaching - batchPricingSavings);

  // Step 4: Routing Split — route 30% of easy classification/extraction requests to cheapest small model
  let routingSplitSavings = 0;
  let routedSmallModel: ModelSpec | null = null;

  if (line.taskType === "classification_extraction") {
    const smallCandidates = getSmallRoutingCandidates(line.taskType);
    let bestSmall: { model: ModelSpec; effectiveCost: number } | null = null;

    for (const candidate of smallCandidates) {
      const effectiveCost = calculateEffectiveModelCost(
        candidate,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
        clampedPrefixShare,
        clampedBatchShare,
      );
      if (
        !bestSmall ||
        effectiveCost < bestSmall.effectiveCost - 1e-9 ||
        (Math.abs(effectiveCost - bestSmall.effectiveCost) <= 1e-9 &&
          candidate.id.localeCompare(bestSmall.model.id) < 0)
      ) {
        bestSmall = { model: candidate, effectiveCost };
      }
    }

    if (
      bestSmall &&
      bestSmall.model.id !== activeModel.id &&
      bestSmall.effectiveCost < costAfterBatch
    ) {
      routingSplitSavings =
        ROUTING_SPLIT_SHARE * (costAfterBatch - bestSmall.effectiveCost);
      routedSmallModel = bestSmall.model;
    }
  }

  const costAfterRouting = Math.max(0, costAfterBatch - routingSplitSavings);

  const levers: LeverBreakdown = {
    modelDowngrade: roundPrecision(modelDowngradeSavings),
    promptCaching: roundPrecision(promptCachingSavings),
    batchPricing: roundPrecision(batchPricingSavings),
    routingSplit: roundPrecision(routingSplitSavings),
    committedCapacity: 0,
  };

  const monthlySavings = roundPrecision(baselineMonthlyCost - costAfterRouting);
  const savingsPct =
    baselineMonthlyCost > 0 ? (monthlySavings / baselineMonthlyCost) * 100 : 0;

  return {
    lineId: line.id,
    lineName: line.name,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    currentModel,
    recommendedModel: activeModel,
    routedSmallModel,
    baselineMonthlyCost: roundPrecision(baselineMonthlyCost),
    costAfterDowngrade: roundPrecision(costAfterDowngrade),
    costAfterCaching: roundPrecision(costAfterCaching),
    costAfterBatch: roundPrecision(costAfterBatch),
    costAfterRouting: roundPrecision(costAfterRouting),
    optimizedMonthlyCost: roundPrecision(costAfterRouting),
    monthlySavings,
    annualSavings: roundPrecision(monthlySavings * 12),
    savingsPct: roundPrecision(savingsPct),
    levers,
    clampedPrefixShare,
    clampedBatchShare,
    recommendationReason: buildRecommendationReason({
      line,
      currentModel,
      recommendedModel: activeModel,
      routedSmallModel,
      levers,
      baselineCost: baselineMonthlyCost,
    }),
    topAlternatives: buildTopAlternatives({
      line,
      currentModel,
      recommendedModel: activeModel,
      baselineCost: baselineMonthlyCost,
      clampedPrefixShare,
      clampedBatchShare,
    }),
  };
}

export function determineCtaMode(
  monthlySavings: number,
  isAlreadyOptimized: boolean,
): CtaMode {
  if (monthlySavings > BOOK_CALL_SAVINGS_THRESHOLD_USD) {
    return "book_call";
  }
  if (isAlreadyOptimized || monthlySavings < LOW_SAVINGS_THRESHOLD_USD) {
    return "price_drop_alert";
  }
  return "save_report";
}

/**
 * Deterministic multi-line LLM Cost Optimization Engine.
 * Zero AI/LLM calls — 100% pure, reproducible arithmetic.
 */
export function optimizeWorkloads(
  workloads: WorkloadLineInput[],
  options: OptimizeOptions = {},
): OptimizationReport {
  if (workloads.length === 0) {
    throw new Error("At least one workload line is required to calculate savings.");
  }

  const includeCommittedCapacity = options.includeCommittedCapacity ?? true;

  // Steps 0–4 per workload line
  const technicalLines = workloads.map((line) => optimizeSingleLineTechnical(line));

  const currentMonthlySpend = roundPrecision(
    technicalLines.reduce((sum, line) => sum + line.baselineMonthlyCost, 0),
  );
  const postTechnicalOptimizationSpend = roundPrecision(
    technicalLines.reduce((sum, line) => sum + line.costAfterRouting, 0),
  );

  // Step 5: Meterline Committed Capacity (20% on top of post-optimization spend when eligible)
  const committedCapacityEligible =
    includeCommittedCapacity &&
    postTechnicalOptimizationSpend >= COMMITTED_CAPACITY_MIN_SPEND_USD;

  const lines: LineOptimizationResult[] = technicalLines.map((line) => {
    const committedCapacity = committedCapacityEligible
      ? roundPrecision(line.costAfterRouting * COMMITTED_CAPACITY_DISCOUNT_RATE)
      : 0;
    const optimizedMonthlyCost = roundPrecision(
      Math.max(0, line.costAfterRouting - committedCapacity),
    );
    const monthlySavings = roundPrecision(
      Math.max(0, line.baselineMonthlyCost - optimizedMonthlyCost),
    );
    const savingsPct =
      line.baselineMonthlyCost > 0
        ? roundPrecision((monthlySavings / line.baselineMonthlyCost) * 100)
        : 0;

    return {
      ...line,
      optimizedMonthlyCost,
      monthlySavings,
      annualSavings: roundPrecision(monthlySavings * 12),
      savingsPct,
      levers: {
        ...line.levers,
        committedCapacity,
      },
    };
  });

  const levers: LeverBreakdown = {
    modelDowngrade: roundPrecision(
      lines.reduce((sum, line) => sum + line.levers.modelDowngrade, 0),
    ),
    promptCaching: roundPrecision(
      lines.reduce((sum, line) => sum + line.levers.promptCaching, 0),
    ),
    batchPricing: roundPrecision(
      lines.reduce((sum, line) => sum + line.levers.batchPricing, 0),
    ),
    routingSplit: roundPrecision(
      lines.reduce((sum, line) => sum + line.levers.routingSplit, 0),
    ),
    committedCapacity: roundPrecision(
      lines.reduce((sum, line) => sum + line.levers.committedCapacity, 0),
    ),
  };

  const optimizedMonthlySpend = roundPrecision(
    lines.reduce((sum, line) => sum + line.optimizedMonthlyCost, 0),
  );
  const monthlySavings = roundPrecision(
    Math.max(0, currentMonthlySpend - optimizedMonthlySpend),
  );
  const annualSavings = roundPrecision(monthlySavings * 12);
  const savingsPct =
    currentMonthlySpend > 0
      ? roundPrecision((monthlySavings / currentMonthlySpend) * 100)
      : 0;

  const isAlreadyOptimized =
    currentMonthlySpend === 0 ||
    monthlySavings < 0.01 ||
    (levers.modelDowngrade === 0 &&
      levers.promptCaching === 0 &&
      levers.batchPricing === 0 &&
      levers.routingSplit === 0 &&
      levers.committedCapacity === 0);

  const ctaMode = determineCtaMode(monthlySavings, isAlreadyOptimized);

  // Portfolio Top-3 comparison defaults to the highest-spend workload line
  const primaryLine = [...lines].sort(
    (a, b) => b.baselineMonthlyCost - a.baselineMonthlyCost,
  )[0];
  const topModels = primaryLine ? primaryLine.topAlternatives : [];

  return {
    lines,
    currentMonthlySpend,
    postTechnicalOptimizationSpend,
    optimizedMonthlySpend,
    monthlySavings,
    annualSavings,
    savingsPct,
    levers,
    committedCapacityEligible,
    isAlreadyOptimized,
    ctaMode,
    topModels,
    assumptions: {
      cacheHitRate: CACHE_HIT_RATE,
      routingSplitShare: ROUTING_SPLIT_SHARE,
      committedCapacityRate: COMMITTED_CAPACITY_DISCOUNT_RATE,
      committedCapacityMinSpendUsd: COMMITTED_CAPACITY_MIN_SPEND_USD,
      pricingCheckedDate: PRICING_CHECKED_DATE,
    },
  };
}
