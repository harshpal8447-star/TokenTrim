import { getModelsByProvider } from "@/lib/models";
import { WorkloadListSchema } from "@/lib/schemas";
import type { ProviderId, WorkloadLineInput } from "@/types/workload";

export const WORKLOAD_STORAGE_KEY = "tokentrim:workloads:v1";
export const WORKLOAD_STORAGE_VERSION = 1;

interface StoredWorkloadEnvelope {
  version: number;
  updatedAt: string;
  workloads: WorkloadLineInput[];
}

export const DEFAULT_WORKLOAD_LINES: WorkloadLineInput[] = [
  {
    id: "line-1",
    name: "Customer Support Chat",
    provider: "openai",
    modelId: "openai:gpt-6-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 450,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.6,
    batchShare: 0,
  },
];

export const EXAMPLE_WORKLOAD_LINES: WorkloadLineInput[] = [
  {
    id: "example-1",
    name: "Support Chat Bot",
    provider: "openai",
    modelId: "openai:gpt-6-astra",
    requestsPerMonth: 45_000,
    avgInputTokens: 2_400,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.65,
    batchShare: 0,
  },
  {
    id: "example-2",
    name: "Nightly Ticket Tagging",
    provider: "anthropic",
    modelId: "anthropic:claude-sonnet-5.5",
    requestsPerMonth: 250_000,
    avgInputTokens: 700,
    avgOutputTokens: 50,
    taskType: "classification_extraction",
    qualityRequirement: "cheapest_that_works",
    repeatedPrefixShare: 0.35,
    batchShare: 1,
  },
  {
    id: "example-3",
    name: "PR Code Review Assistant",
    provider: "anthropic",
    modelId: "anthropic:claude-fable-5.2",
    requestsPerMonth: 15_000,
    avgInputTokens: 4_500,
    avgOutputTokens: 900,
    taskType: "code_generation",
    qualityRequirement: "must_stay_frontier",
    repeatedPrefixShare: 0.4,
    batchShare: 0.2,
  },
];

export function cloneWorkloads(lines: WorkloadLineInput[]): WorkloadLineInput[] {
  return lines.map((line) => ({
    ...line,
    inferredFields: line.inferredFields ? [...line.inferredFields] : undefined,
  }));
}

export function createEmptyWorkloadLine(
  index: number,
  provider: ProviderId = "openai",
): WorkloadLineInput {
  const providerModels = getModelsByProvider(provider);
  const defaultModel = providerModels[0];

  return {
    id: `line-${Date.now()}-${index}`,
    name: `Workload Line ${index}`,
    provider,
    modelId: defaultModel ? defaultModel.id : "openai:gpt-6-astra",
    requestsPerMonth: 25_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.3,
    batchShare: 0,
  };
}

export function serializeWorkloads(workloads: WorkloadLineInput[]): string {
  const envelope: StoredWorkloadEnvelope = {
    version: WORKLOAD_STORAGE_VERSION,
    updatedAt: new Date().toISOString(),
    workloads,
  };
  return JSON.stringify(envelope);
}

/**
 * Safely parses and validates serialized workload state from localStorage.
 * Returns null if missing, malformed, version-mismatched, or schema-invalid.
 */
export function deserializeWorkloads(raw: string | null): WorkloadLineInput[] | null {
  if (!raw) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("version" in parsed) ||
    !("workloads" in parsed)
  ) {
    return null;
  }

  const envelope = parsed as { version: unknown; workloads: unknown };
  if (envelope.version !== WORKLOAD_STORAGE_VERSION) {
    return null;
  }

  const validation = WorkloadListSchema.safeParse(envelope.workloads);
  if (!validation.success) {
    return null;
  }

  return validation.data;
}

export function loadWorkloadsFromStorage(): WorkloadLineInput[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(WORKLOAD_STORAGE_KEY);
    return deserializeWorkloads(raw);
  } catch {
    return null;
  }
}

export function saveWorkloadsToStorage(workloads: WorkloadLineInput[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(
      WORKLOAD_STORAGE_KEY,
      serializeWorkloads(workloads),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearWorkloadsStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(WORKLOAD_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted private browsing modes
  }
}
