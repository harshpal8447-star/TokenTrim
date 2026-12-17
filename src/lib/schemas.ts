import { z } from "zod";
import { getModelById } from "@/lib/models";
import {
  INFERRED_FIELD_NAMES,
  MONTHLY_SPEND_BANDS,
  PROVIDER_IDS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type WorkloadLineInput,
} from "@/types/workload";

export const MAX_PLAIN_ENGLISH_CHARS = 1000;
export const MAX_WORKLOAD_LINES = 10;

export const ProviderIdSchema = z.enum(PROVIDER_IDS);
export const TaskTypeSchema = z.enum(TASK_TYPES);
export const QualityRequirementSchema = z.enum(QUALITY_REQUIREMENTS);
export const InferredFieldNameSchema = z.enum(INFERRED_FIELD_NAMES);
export const MonthlySpendBandSchema = z.enum(MONTHLY_SPEND_BANDS);

const BaseWorkloadLineSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1, "Workload name is required").max(120),
  provider: ProviderIdSchema,
  modelId: z.string().trim().min(1, "Model selection is required").max(80),
  requestsPerMonth: z
    .number()
    .finite()
    .min(0, "Requests per month cannot be negative")
    .max(10_000_000_000, "Requests per month exceeds realistic limit"),
  avgInputTokens: z
    .number()
    .finite()
    .min(0, "Average input tokens cannot be negative")
    .max(2_000_000, "Average input tokens exceeds 2M context limit"),
  avgOutputTokens: z
    .number()
    .finite()
    .min(0, "Average output tokens cannot be negative")
    .max(500_000, "Average output tokens exceeds 500k output limit"),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixShare: z.number().finite().min(0).max(1),
  batchShare: z.number().finite().min(0).max(1),
  inferredFields: z.array(InferredFieldNameSchema).optional(),
  assumptions: z.string().trim().max(240).optional(),
});

function validateProviderModelMatch(
  line: { provider: string; modelId: string },
  ctx: z.RefinementCtx,
) {
  const model = getModelById(line.modelId);
  if (!model) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["modelId"],
      message: `Unknown modelId "${line.modelId}" in TokenTrim catalog`,
    });
    return;
  }
  if (model.provider !== line.provider) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["provider"],
      message: `Model "${line.modelId}" belongs to provider "${model.provider}", not "${line.provider}"`,
    });
  }
}

export const WorkloadLineInputSchema = BaseWorkloadLineSchema.superRefine(
  validateProviderModelMatch,
);

export const WorkloadListSchema = z
  .array(WorkloadLineInputSchema)
  .min(1, "Add at least one workload line")
  .max(MAX_WORKLOAD_LINES, `Maximum ${MAX_WORKLOAD_LINES} workload lines`);

/** Request body schema for `/api/parse-workload` (strictly bounded to 1,000 chars) */
export const PlainEnglishRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(10, "Please describe your workload in at least 10 characters.")
    .max(
      MAX_PLAIN_ENGLISH_CHARS,
      `Description must be ${MAX_PLAIN_ENGLISH_CHARS} characters or fewer.`,
    ),
});

/** Single line returned by the Plain-English Intake LLM */
export const ParsedWorkloadLineSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    provider: ProviderIdSchema,
    modelId: z.string().trim().min(1).max(80),
    requestsPerMonth: z.number().finite().min(0).max(10_000_000_000),
    avgInputTokens: z.number().finite().min(0).max(2_000_000),
    avgOutputTokens: z.number().finite().min(0).max(500_000),
    taskType: TaskTypeSchema,
    qualityRequirement: QualityRequirementSchema,
    repeatedPrefixShare: z.number().finite().min(0).max(1),
    batchShare: z.number().finite().min(0).max(1),
    inferredFields: z.array(InferredFieldNameSchema).default([]),
    assumptions: z.string().trim().max(240).optional(),
  })
  .superRefine(validateProviderModelMatch);

/** Strict JSON schema expected from the Plain-English Intake LLM */
export const LlmIntakeResponseSchema = z.object({
  workloads: z.array(ParsedWorkloadLineSchema).min(1).max(MAX_WORKLOAD_LINES),
  summary: z.string().trim().max(300).optional(),
});

export type LlmIntakeResponse = z.infer<typeof LlmIntakeResponseSchema>;

export type LlmParseResult =
  | {
      ok: true;
      workloads: WorkloadLineInput[];
      summary?: string;
    }
  | {
      ok: false;
      fallbackToManual: true;
      errorCode: "MALFORMED_JSON" | "SCHEMA_VALIDATION_FAILED";
      message: string;
      issues?: string[];
    };

/**
 * Parses and strictly validates raw text from the Plain-English Intake LLM.
 * Never throws: any malformed JSON, missing field, or invalid enum returns
 * `{ ok: false, fallbackToManual: true }` so the UI can cleanly fall back to
 * the manual workload form with a clear banner.
 */
export function parseLlmIntakeOutput(rawOutput: string): LlmParseResult {
  const trimmed = rawOutput.trim();
  if (!trimmed) {
    return {
      ok: false,
      fallbackToManual: true,
      errorCode: "MALFORMED_JSON",
      message: "AI parser returned an empty response. Please use the manual form.",
    };
  }

  // Strip optional ```json ... ``` markdown code fences if an LLM includes them
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidateJson = fenceMatch ? fenceMatch[1].trim() : trimmed;

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(candidateJson);
  } catch {
    return {
      ok: false,
      fallbackToManual: true,
      errorCode: "MALFORMED_JSON",
      message:
        "AI parser returned malformed JSON. You can enter your workload manually below.",
    };
  }

  const validation = LlmIntakeResponseSchema.safeParse(parsedJson);
  if (!validation.success) {
    const issues = validation.error.issues.map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      return `${path}${issue.message}`;
    });
    return {
      ok: false,
      fallbackToManual: true,
      errorCode: "SCHEMA_VALIDATION_FAILED",
      message:
        "AI parser output failed validation. You can review or enter your workload manually below.",
      issues,
    };
  }

  const workloads: WorkloadLineInput[] = validation.data.workloads.map(
    (line, index) => ({
      id: `inferred-${index + 1}`,
      ...line,
      inferredFields: Array.from(new Set(line.inferredFields)),
    }),
  );

  return {
    ok: true,
    workloads,
    summary: validation.data.summary,
  };
}

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === "string" && value.trim() === "") {
    return undefined;
  }
  return value;
}

export const LeadIntentSchema = z.enum([
  "save_report",
  "book_call",
  "price_drop_alert",
]);

/** Lead capture & report save request schema (Slice 5 — `/api/reports`) */
export const LeadSubmissionSchema = z.object({
  email: z.string().trim().email("Enter a valid work email address").max(254),
  companyName: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .max(120, "Company name must be 120 characters or fewer")
      .optional(),
  ),
  role: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .max(100, "Role must be 100 characters or fewer")
      .optional(),
  ),
  monthlySpendBand: z.preprocess(
    emptyToUndefined,
    MonthlySpendBandSchema.optional(),
  ),
  intent: LeadIntentSchema.default("save_report"),
  workloads: WorkloadListSchema,
});

export type LeadSubmissionInput = z.infer<typeof LeadSubmissionSchema>;

/** Strict allow-list schema for public workload items (no PII or internal metadata) */
export const PublicWorkloadLineSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    provider: ProviderIdSchema,
    modelId: z.string().min(1),
    requestsPerMonth: z.number().min(0),
    avgInputTokens: z.number().min(0),
    avgOutputTokens: z.number().min(0),
    taskType: TaskTypeSchema,
    qualityRequirement: QualityRequirementSchema,
    repeatedPrefixShare: z.number().min(0).max(1),
    batchShare: z.number().min(0).max(1),
  })
  .strict();
