import { describe, expect, it } from "vitest";
import {
  MAX_PLAIN_ENGLISH_CHARS,
  PlainEnglishRequestSchema,
  parseLlmIntakeOutput,
} from "@/lib/schemas";

describe("Plain-English LLM intake validation", () => {
  it("accepts valid structured JSON output and preserves inferred-field flags", () => {
    const validRawJson = JSON.stringify({
      summary: "Parsed 2 production workloads from your description.",
      workloads: [
        {
          name: "Customer Support Bot",
          provider: "openai",
          modelId: "openai:gpt-6-astra",
          requestsPerMonth: 40_000,
          avgInputTokens: 2_500,
          avgOutputTokens: 450,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.65,
          batchShare: 0,
          inferredFields: [
            "modelId",
            "avgInputTokens",
            "avgOutputTokens",
            "repeatedPrefixShare",
            "modelId",
          ],
          assumptions:
            "Mapped GPT-4-class mention to GPT-6-Astra and assumed 65% repeated system prompt.",
        },
        {
          name: "Nightly Ticket Tagging",
          provider: "openai",
          modelId: "openai:gpt-6.1-sol",
          requestsPerMonth: 200_000,
          avgInputTokens: 600,
          avgOutputTokens: 50,
          taskType: "classification_extraction",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixShare: 0.3,
          batchShare: 1,
          inferredFields: ["provider", "modelId", "avgInputTokens", "batchShare"],
          assumptions: "Nightly job allows 100% 24h batch execution.",
        },
      ],
    });

    const result = parseLlmIntakeOutput(validRawJson);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.workloads).toHaveLength(2);
    expect(result.workloads[0].name).toBe("Customer Support Bot");
    expect(result.workloads[0].inferredFields).toEqual([
      "modelId",
      "avgInputTokens",
      "avgOutputTokens",
      "repeatedPrefixShare",
    ]);
    expect(result.workloads[1].batchShare).toBe(1);
    expect(result.workloads[1].inferredFields).toContain("batchShare");

    // Also accepts fenced ```json blocks cleanly
    const fencedResult = parseLlmIntakeOutput(`\`\`\`json\n${validRawJson}\n\`\`\``);
    expect(fencedResult.ok).toBe(true);
  });

  it("rejects malformed JSON, missing fields, invalid enums, and provider/model mismatches with manual-form fallback", () => {
    // 1. Malformed JSON syntax
    const malformed = parseLlmIntakeOutput("{ workloads: [broken json");
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) {
      expect(malformed.fallbackToManual).toBe(true);
      expect(malformed.errorCode).toBe("MALFORMED_JSON");
    }

    // 2. Empty response
    const empty = parseLlmIntakeOutput("   ");
    expect(empty.ok).toBe(false);
    if (!empty.ok) {
      expect(empty.fallbackToManual).toBe(true);
      expect(empty.errorCode).toBe("MALFORMED_JSON");
    }

    // 3. Missing required fields (requestsPerMonth, avgInputTokens, avgOutputTokens)
    const missingFields = parseLlmIntakeOutput(
      JSON.stringify({
        workloads: [
          {
            name: "Incomplete Line",
            provider: "openai",
            modelId: "openai:gpt-6-astra",
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 0.2,
            batchShare: 0,
          },
        ],
      }),
    );
    expect(missingFields.ok).toBe(false);
    if (!missingFields.ok) {
      expect(missingFields.fallbackToManual).toBe(true);
      expect(missingFields.errorCode).toBe("SCHEMA_VALIDATION_FAILED");
    }

    // 4. Invalid taskType enum value
    const invalidEnum = parseLlmIntakeOutput(
      JSON.stringify({
        workloads: [
          {
            name: "Invalid Task",
            provider: "openai",
            modelId: "openai:gpt-6-astra",
            requestsPerMonth: 10_000,
            avgInputTokens: 500,
            avgOutputTokens: 200,
            taskType: "video_generation",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 0.2,
            batchShare: 0,
            inferredFields: [],
          },
        ],
      }),
    );
    expect(invalidEnum.ok).toBe(false);
    if (!invalidEnum.ok) {
      expect(invalidEnum.fallbackToManual).toBe(true);
      expect(invalidEnum.errorCode).toBe("SCHEMA_VALIDATION_FAILED");
    }

    // 5. Provider/model mismatch (claims openai provider for an anthropic modelId)
    const mismatch = parseLlmIntakeOutput(
      JSON.stringify({
        workloads: [
          {
            name: "Mismatched Provider",
            provider: "openai",
            modelId: "anthropic:claude-sonnet-5.5",
            requestsPerMonth: 10_000,
            avgInputTokens: 500,
            avgOutputTokens: 200,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 0.2,
            batchShare: 0,
            inferredFields: [],
          },
        ],
      }),
    );
    expect(mismatch.ok).toBe(false);
    if (!mismatch.ok) {
      expect(mismatch.fallbackToManual).toBe(true);
      expect(mismatch.errorCode).toBe("SCHEMA_VALIDATION_FAILED");
    }
  });

  it("enforces the 1,000-character max length cap on Plain-English intake requests", () => {
    const tooLong = "a".repeat(MAX_PLAIN_ENGLISH_CHARS + 1);
    const overLimit = PlainEnglishRequestSchema.safeParse({ text: tooLong });
    expect(overLimit.success).toBe(false);

    const tooShort = PlainEnglishRequestSchema.safeParse({ text: "chat" });
    expect(tooShort.success).toBe(false);

    const exactLimit = "a".repeat(MAX_PLAIN_ENGLISH_CHARS);
    const ok = PlainEnglishRequestSchema.safeParse({ text: exactLimit });
    expect(ok.success).toBe(true);
  });
});
