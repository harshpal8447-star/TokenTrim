import { describe, expect, it } from "vitest";
import {
  CACHE_HIT_RATE,
  COMMITTED_CAPACITY_DISCOUNT_RATE,
  ROUTING_SPLIT_SHARE,
  calculateBatchPricingSavings,
  calculateMonthlyTokenCost,
  calculatePromptCachingSavings,
  optimizeWorkloads,
} from "@/lib/cost-engine";
import {
  MODEL_CATALOG,
  getModelById,
  getModelsByProvider,
} from "@/lib/models";
import { PROVIDER_IDS, type WorkloadLineInput } from "@/types/workload";

describe("Model catalog integrity", () => {
  it("supports all 6 providers with flagship, mid-tier, and smallest models (including DeepSeek)", () => {
    expect(PROVIDER_IDS).toHaveLength(6);

    for (const provider of PROVIDER_IDS) {
      const models = getModelsByProvider(provider);
      expect(models.length).toBeGreaterThanOrEqual(3);

      const tiers = new Set(models.map((m) => m.catalogTier));
      expect(tiers.has("flagship")).toBe(true);
      expect(tiers.has("mid-tier")).toBe(true);
      expect(tiers.has("smallest")).toBe(true);
    }

    // Verify DeepSeek explicitly has all 3 tiers
    const deepseekModels = getModelsByProvider("deepseek");
    expect(deepseekModels.map((m) => m.id)).toEqual([
      "deepseek:deepseek-v4-pro",
      "deepseek:deepseek-v4.1-flash",
      "deepseek:deepseek-r1-distill-llama-8b",
    ]);
    expect(MODEL_CATALOG.length).toBe(19);
  });
});

describe("Deterministic cost engine", () => {
  it("calculates baseline monthly spend accurately for single and multi-line workloads", () => {
    const astra = getModelById("openai:gpt-6-astra")!;
    const sonnet = getModelById("anthropic:claude-sonnet-5.5")!;

    // 40,000 req * (2,000 * $10 + 500 * $50) / 1,000,000 = 40,000 * 45,000 / 1e6 = $1,800.00
    const supportBaseline = calculateMonthlyTokenCost(astra, 40_000, 2_000, 500);
    expect(supportBaseline).toBeCloseTo(1800, 6);

    // 200,000 req * (600 * $2 + 40 * $10) / 1,000,000 = 200,000 * 1,600 / 1e6 = $320.00
    const taggingBaseline = calculateMonthlyTokenCost(sonnet, 200_000, 600, 40);
    expect(taggingBaseline).toBeCloseTo(320, 6);

    const workloads: WorkloadLineInput[] = [
      {
        id: "line-1",
        name: "Customer Support Bot",
        provider: "openai",
        modelId: "openai:gpt-6-astra",
        requestsPerMonth: 40_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0,
        batchShare: 0,
      },
      {
        id: "line-2",
        name: "Nightly Ticket Tagging",
        provider: "anthropic",
        modelId: "anthropic:claude-sonnet-5.5",
        requestsPerMonth: 200_000,
        avgInputTokens: 600,
        avgOutputTokens: 40,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0,
        batchShare: 0,
      },
    ];

    const report = optimizeWorkloads(workloads);
    expect(report.lines[0].baselineMonthlyCost).toBeCloseTo(1800, 6);
    expect(report.lines[1].baselineMonthlyCost).toBeCloseTo(320, 6);
    expect(report.currentMonthlySpend).toBeCloseTo(2120, 6);
  });

  it("enforces strict anti-double-counting so caching, batching, and routing apply sequentially only on the active surviving model", () => {
    const workload: WorkloadLineInput = {
      id: "anti-dc-1",
      name: "Ticket Classifier on Frontier Model",
      provider: "openai",
      modelId: "openai:gpt-6-astra",
      requestsPerMonth: 500_000,
      avgInputTokens: 1_500,
      avgOutputTokens: 200,
      taskType: "classification_extraction",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.8,
      batchShare: 0.6,
    };

    const report = optimizeWorkloads([workload]);
    const line = report.lines[0];
    const replacedModel = getModelById("openai:gpt-6-astra")!;
    const activeModel = line.recommendedModel;

    // 1. Model downgrade moved off GPT-6-Astra ($10/$50) to Gemini 3.5 Flash-Lite ($0.10/$0.40)
    expect(activeModel.id).toBe("google:gemini-3.5-flash-lite");
    expect(line.levers.modelDowngrade).toBeGreaterThan(0);

    // 2. Prompt caching MUST be calculated on activeModel ($0.10/1M), NEVER on replaced GPT-6-Astra ($10/1M)
    const expectedCachingOnActive = calculatePromptCachingSavings(
      activeModel,
      workload.requestsPerMonth,
      workload.avgInputTokens,
      workload.repeatedPrefixShare,
    );
    const naiveCachingOnReplaced = calculatePromptCachingSavings(
      replacedModel,
      workload.requestsPerMonth,
      workload.avgInputTokens,
      workload.repeatedPrefixShare,
    );

    expect(line.levers.promptCaching).toBeCloseTo(expectedCachingOnActive, 6);
    expect(naiveCachingOnReplaced).toBeGreaterThan(line.levers.promptCaching * 50);
    expect(line.costAfterCaching).toBeCloseTo(
      line.costAfterDowngrade - line.levers.promptCaching,
      6,
    );

    // 3. Batch pricing MUST be calculated on costAfterCaching (NOT baseline or costAfterDowngrade)
    const expectedBatch = calculateBatchPricingSavings(
      activeModel,
      line.costAfterCaching,
      workload.batchShare,
    );
    expect(line.levers.batchPricing).toBeCloseTo(expectedBatch, 6);
    expect(line.costAfterBatch).toBeCloseTo(
      line.costAfterCaching - line.levers.batchPricing,
      6,
    );

    // 4. Routing split (30% easy classification_extraction to Llama 3.1 8B) applies strictly on costAfterBatch
    expect(line.routedSmallModel?.id).toBe("open-weight:llama-3.1-8b");
    expect(line.levers.routingSplit).toBeGreaterThan(0);
    expect(line.levers.routingSplit).toBeLessThan(
      ROUTING_SPLIT_SHARE * line.costAfterBatch,
    );
    expect(line.costAfterRouting).toBeCloseTo(
      line.costAfterBatch - line.levers.routingSplit,
      6,
    );

    // 5. Total savings NEVER exceed baseline spend, and sum of all 5 levers equals exact savings
    const sumOfLevers =
      line.levers.modelDowngrade +
      line.levers.promptCaching +
      line.levers.batchPricing +
      line.levers.routingSplit +
      line.levers.committedCapacity;

    expect(sumOfLevers).toBeCloseTo(line.monthlySavings, 5);
    expect(line.monthlySavings).toBeCloseTo(
      line.baselineMonthlyCost - line.optimizedMonthlyCost,
      5,
    );
    expect(line.optimizedMonthlyCost).toBeGreaterThan(0);
    expect(line.monthlySavings).toBeLessThan(line.baselineMonthlyCost);
  });

  it("triggers the Meterline Call CTA when monthly savings exceed $1,000/month and applies committed capacity above threshold", () => {
    const workloads: WorkloadLineInput[] = [
      {
        id: "enterprise-code",
        name: "AI Code Assistant",
        provider: "openai",
        modelId: "openai:gpt-6-astra",
        requestsPerMonth: 100_000,
        avgInputTokens: 3_000,
        avgOutputTokens: 800,
        taskType: "code_generation",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixShare: 0.4,
        batchShare: 0,
      },
      {
        id: "enterprise-rag",
        name: "Enterprise Document Q&A",
        provider: "anthropic",
        modelId: "anthropic:claude-fable-5.2",
        requestsPerMonth: 80_000,
        avgInputTokens: 4_000,
        avgOutputTokens: 400,
        taskType: "rag_qa",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixShare: 0.5,
        batchShare: 0.25,
      },
    ];

    const report = optimizeWorkloads(workloads);

    expect(report.monthlySavings).toBeGreaterThan(1000);
    expect(report.ctaMode).toBe("book_call");
    expect(report.isAlreadyOptimized).toBe(false);
    expect(report.committedCapacityEligible).toBe(true);
    expect(report.levers.committedCapacity).toBeCloseTo(
      report.postTechnicalOptimizationSpend * COMMITTED_CAPACITY_DISCOUNT_RATE,
      5,
    );
    expect(report.annualSavings).toBeCloseTo(report.monthlySavings * 12, 5);
    expect(report.topModels).toHaveLength(3);
    expect(report.lines[0].recommendationReason.length).toBeGreaterThan(20);
  });

  it("triggers the price-drop alert state with zero fabricated savings on already-efficient or <$50/mo workloads", () => {
    // Case A: Already on cheapest model (Llama 3.1 8B) with 0% prefix, 0% batch, spend < $250 committed-capacity floor
    const alreadyOptimal: WorkloadLineInput = {
      id: "lean-1",
      name: "Lean Tagging Pipeline",
      provider: "open-weight",
      modelId: "open-weight:llama-3.1-8b",
      requestsPerMonth: 1_000_000,
      avgInputTokens: 800,
      avgOutputTokens: 200,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0,
      batchShare: 0,
    };

    const optimalReport = optimizeWorkloads([alreadyOptimal]);
    expect(optimalReport.currentMonthlySpend).toBeCloseTo(50, 6);
    expect(optimalReport.monthlySavings).toBe(0);
    expect(optimalReport.optimizedMonthlySpend).toBeCloseTo(50, 6);
    expect(optimalReport.committedCapacityEligible).toBe(false);
    expect(optimalReport.isAlreadyOptimized).toBe(true);
    expect(optimalReport.ctaMode).toBe("price_drop_alert");
    expect(optimalReport.lines[0].recommendedModel.id).toBe(
      "open-weight:llama-3.1-8b",
    );

    // Case B: Small savings (< $50/month) still triggers price_drop_alert
    const tinySavings: WorkloadLineInput = {
      id: "small-1",
      name: "Low-Volume Support Drafts",
      provider: "openai",
      modelId: "openai:gpt-6.1-sol",
      requestsPerMonth: 2_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 500,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.2,
      batchShare: 0,
    };

    const smallReport = optimizeWorkloads([tinySavings]);
    expect(smallReport.currentMonthlySpend).toBeCloseTo(14, 6);
    expect(smallReport.monthlySavings).toBeGreaterThan(0);
    expect(smallReport.monthlySavings).toBeLessThan(50);
    expect(smallReport.ctaMode).toBe("price_drop_alert");

    // Case C: Never fabricates a downgrade when current model is already cheaper than frontier candidates
    const cheapWithFrontierReq: WorkloadLineInput = {
      id: "no-upgrade-1",
      name: "Already Budget Model",
      provider: "open-weight",
      modelId: "open-weight:llama-3.1-8b",
      requestsPerMonth: 500_000,
      avgInputTokens: 500,
      avgOutputTokens: 100,
      taskType: "chat",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0,
      batchShare: 0,
    };

    const noUpgradeReport = optimizeWorkloads([cheapWithFrontierReq]);
    expect(noUpgradeReport.lines[0].levers.modelDowngrade).toBe(0);
    expect(noUpgradeReport.lines[0].recommendedModel.id).toBe(
      "open-weight:llama-3.1-8b",
    );
    expect(noUpgradeReport.monthlySavings).toBe(0);
    expect(noUpgradeReport.ctaMode).toBe("price_drop_alert");
  });

  it("handles edge cases: clamps prefixShare/batchShare to [0, 1], supports zero requests, and rejects negative tokens", () => {
    // 1. Out-of-range prefixShare (>1) and batchShare (<0) are clamped to [0, 1]
    const outOfRangeShares: WorkloadLineInput = {
      id: "clamp-1",
      name: "Clamped Shares Test",
      provider: "mistral",
      modelId: "mistral:mistral-large-4",
      requestsPerMonth: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 500,
      taskType: "chat",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 1.75,
      batchShare: -0.4,
    };

    const clampedReport = optimizeWorkloads([outOfRangeShares]);
    const clampedLine = clampedReport.lines[0];
    expect(clampedLine.clampedPrefixShare).toBe(1);
    expect(clampedLine.clampedBatchShare).toBe(0);
    expect(clampedLine.levers.batchPricing).toBe(0);

    // Caching savings with clamped prefixShare=1 on Mistral Large 4 ($0.70 in, $0.70 write, $0.07 read)
    const mistralLarge = getModelById("mistral:mistral-large-4")!;
    const expectedCacheSavings =
      (100_000 *
        1_000 *
        1 *
        (0.7 - ((1 - CACHE_HIT_RATE) * 0.7 + CACHE_HIT_RATE * 0.07))) /
      1_000_000;
    expect(clampedLine.levers.promptCaching).toBeCloseTo(
      expectedCacheSavings,
      6,
    );
    expect(clampedLine.recommendedModel.id).toBe(mistralLarge.id);

    // 2. Zero requests produces $0 spend and $0 savings cleanly with no NaN
    const zeroRequests: WorkloadLineInput = {
      ...outOfRangeShares,
      id: "zero-1",
      requestsPerMonth: 0,
      repeatedPrefixShare: 0.5,
      batchShare: 0.5,
    };
    const zeroReport = optimizeWorkloads([zeroRequests]);
    expect(zeroReport.currentMonthlySpend).toBe(0);
    expect(zeroReport.optimizedMonthlySpend).toBe(0);
    expect(zeroReport.monthlySavings).toBe(0);
    expect(zeroReport.savingsPct).toBe(0);
    expect(Number.isNaN(zeroReport.savingsPct)).toBe(false);
    expect(zeroReport.ctaMode).toBe("price_drop_alert");

    // 3. Negative input tokens, output tokens, or requests throw RangeError
    expect(() =>
      optimizeWorkloads([{ ...outOfRangeShares, avgInputTokens: -100 }]),
    ).toThrow(RangeError);
    expect(() =>
      optimizeWorkloads([{ ...outOfRangeShares, avgOutputTokens: -1 }]),
    ).toThrow(RangeError);
    expect(() =>
      optimizeWorkloads([{ ...outOfRangeShares, requestsPerMonth: -50 }]),
    ).toThrow(RangeError);
  });

  it("falls back to $0 when the active model does not support prompt caching or batch pricing", () => {
    const distillModel = getModelById(
      "deepseek:deepseek-r1-distill-llama-8b",
    )!;
    const llama405b = getModelById("open-weight:llama-3.1-405b")!;

    // DeepSeek-R1-Distill-Llama-8B supports neither caching nor batch
    expect(
      calculatePromptCachingSavings(distillModel, 1_000_000, 1_000, 0.9),
    ).toBe(0);
    expect(calculateBatchPricingSavings(distillModel, 500, 0.8)).toBe(0);

    // Llama 3.1 405B does NOT support prompt caching, but DOES support 50% batch
    expect(
      calculatePromptCachingSavings(llama405b, 100_000, 2_000, 0.75),
    ).toBe(0);
    expect(calculateBatchPricingSavings(llama405b, 400, 0.5)).toBeCloseTo(
      100,
      6,
    );

    // End-to-end check: workload kept on DeepSeek-R1-Distill-Llama-8B (frontier requirement prevents downgrade)
    const report = optimizeWorkloads([
      {
        id: "no-cache-batch",
        name: "Hosted Distill Job",
        provider: "deepseek",
        modelId: "deepseek:deepseek-r1-distill-llama-8b",
        requestsPerMonth: 500_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 200,
        taskType: "summarisation",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixShare: 0.85,
        batchShare: 0.9,
      },
    ]);

    expect(report.lines[0].recommendedModel.id).toBe(
      "deepseek:deepseek-r1-distill-llama-8b",
    );
    expect(report.lines[0].levers.promptCaching).toBe(0);
    expect(report.lines[0].levers.batchPricing).toBe(0);
    expect(report.monthlySavings).toBe(0);
  });

  it("triggers the save_report CTA for moderate savings ($50-$1,000/mo) and provides sorted Top-3 alternatives with trade-offs per line", () => {
    const moderateWorkload: WorkloadLineInput = {
      id: "moderate-1",
      name: "Mid-Market RAG Docs",
      provider: "anthropic",
      modelId: "anthropic:claude-sonnet-5.5",
      requestsPerMonth: 50_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 300,
      taskType: "rag_qa",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.4,
      batchShare: 0,
    };

    const report = optimizeWorkloads([moderateWorkload]);
    expect(report.monthlySavings).toBeGreaterThanOrEqual(50);
    expect(report.monthlySavings).toBeLessThanOrEqual(1000);
    expect(report.ctaMode).toBe("save_report");

    const top3 = report.lines[0].topAlternatives;
    expect(top3).toHaveLength(3);
    expect(top3.some((item) => item.isRecommended)).toBe(true);
    expect(top3[0].monthlyCost).toBeLessThanOrEqual(top3[1].monthlyCost);
    expect(top3[1].monthlyCost).toBeLessThanOrEqual(top3[2].monthlyCost);
    for (const item of top3) {
      expect(item.tradeOff.length).toBeGreaterThan(10);
      expect(item.qualityLabel.length).toBeGreaterThan(0);
    }
  });
});
