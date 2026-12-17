import { describe, expect, it } from "vitest";
import { optimizeWorkloads } from "@/lib/cost-engine";
import { sanitizeReportForPublic } from "@/lib/sanitize-report";
import type { StoredReportRecord, WorkloadLineInput } from "@/types/workload";

describe("Public share-link PII sanitization", () => {
  it("strips email, companyName, role, spend band, and IP while preserving workloads and savings", () => {
    const workloads: WorkloadLineInput[] = [
      {
        id: "w-1",
        name: "Support Copilot",
        provider: "openai",
        modelId: "openai:gpt-6-astra",
        requestsPerMonth: 50_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.6,
        batchShare: 0,
        inferredFields: ["avgInputTokens"],
        assumptions: "Internal note not meant for public view",
      },
    ];

    const report = optimizeWorkloads(workloads);

    const storedRecord: StoredReportRecord = {
      id: "rpt_9f8a7b6c",
      createdAt: "2026-12-17T10:00:00.000Z",
      email: "cto@secret-acme-corp.io",
      companyName: "Secret Acme Corp",
      role: "VP of Engineering",
      monthlySpendBand: "25k_to_100k",
      requesterIp: "203.0.113.42",
      workloads,
      report,
    };

    const publicPayload = sanitizeReportForPublic(storedRecord);
    const serialized = JSON.stringify(publicPayload);

    // PII fields MUST NOT exist on the public payload object or anywhere in serialized JSON
    expect("email" in publicPayload).toBe(false);
    expect("companyName" in publicPayload).toBe(false);
    expect("role" in publicPayload).toBe(false);
    expect("monthlySpendBand" in publicPayload).toBe(false);
    expect("requesterIp" in publicPayload).toBe(false);

    expect(serialized).not.toContain("cto@secret-acme-corp.io");
    expect(serialized).not.toContain("Secret Acme Corp");
    expect(serialized).not.toContain("VP of Engineering");
    expect(serialized).not.toContain("203.0.113.42");
    expect(serialized).not.toContain("Internal note not meant for public view");

    // Non-PII report data (workloads, models, savings) MUST be preserved intact
    expect(publicPayload.id).toBe("rpt_9f8a7b6c");
    expect(publicPayload.createdAt).toBe("2026-12-17T10:00:00.000Z");
    expect(publicPayload.workloads).toHaveLength(1);
    expect(publicPayload.workloads[0].modelId).toBe("openai:gpt-6-astra");
    expect(publicPayload.report.currentMonthlySpend).toBe(
      report.currentMonthlySpend,
    );
    expect(publicPayload.report.optimizedMonthlySpend).toBe(
      report.optimizedMonthlySpend,
    );
    expect(publicPayload.report.monthlySavings).toBe(report.monthlySavings);
  });
});
