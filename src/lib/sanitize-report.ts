import { PublicWorkloadLineSchema } from "@/lib/schemas";
import type { PublicReport, StoredReportRecord } from "@/types/workload";

/**
 * Strips ALL PII (email, companyName, role, monthlySpendBand, requesterIp, etc.)
 * from a stored report record using a strict allow-list projection so public
 * share links (`/report/[id]`) and OG images (`/api/og/[id]`) only expose
 * workloads, models, and savings figures.
 */
export function sanitizeReportForPublic(
  record: StoredReportRecord,
): PublicReport {
  const sanitizedWorkloads = record.workloads.map((line) =>
    PublicWorkloadLineSchema.parse({
      id: line.id,
      name: line.name,
      provider: line.provider,
      modelId: line.modelId,
      requestsPerMonth: line.requestsPerMonth,
      avgInputTokens: line.avgInputTokens,
      avgOutputTokens: line.avgOutputTokens,
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      repeatedPrefixShare: line.repeatedPrefixShare,
      batchShare: line.batchShare,
    }),
  );

  return {
    id: record.id,
    createdAt: record.createdAt,
    workloads: sanitizedWorkloads,
    report: record.report,
  };
}
