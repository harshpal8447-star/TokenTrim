import { describe, expect, it } from "vitest";
import { optimizeWorkloads } from "@/lib/cost-engine";
import { WorkloadListSchema } from "@/lib/schemas";
import {
  DEFAULT_WORKLOAD_LINES,
  EXAMPLE_WORKLOAD_LINES,
  WORKLOAD_STORAGE_VERSION,
  deserializeWorkloads,
  serializeWorkloads,
} from "@/lib/storage";

describe("Workload presets and localStorage persistence", () => {
  it("validates default and example workload presets and round-trips through versioned serialization", () => {
    expect(WorkloadListSchema.safeParse(DEFAULT_WORKLOAD_LINES).success).toBe(
      true,
    );
    expect(WorkloadListSchema.safeParse(EXAMPLE_WORKLOAD_LINES).success).toBe(
      true,
    );

    const serialized = serializeWorkloads(EXAMPLE_WORKLOAD_LINES);
    const hydrated = deserializeWorkloads(serialized);

    expect(hydrated).not.toBeNull();
    expect(hydrated).toHaveLength(EXAMPLE_WORKLOAD_LINES.length);
    expect(hydrated?.[0].name).toBe("Support Chat Bot");
    expect(hydrated?.[1].batchShare).toBe(1);

    // Example preset calculates meaningful multi-line savings deterministically
    const report = optimizeWorkloads(EXAMPLE_WORKLOAD_LINES);
    expect(report.currentMonthlySpend).toBeGreaterThan(1000);
    expect(report.monthlySavings).toBeGreaterThan(1000);
    expect(report.ctaMode).toBe("book_call");
  });

  it("safely rejects corrupted, version-mismatched, or invalid localStorage payloads", () => {
    expect(deserializeWorkloads(null)).toBeNull();
    expect(deserializeWorkloads("{broken-json")).toBeNull();
    expect(
      deserializeWorkloads(
        JSON.stringify({
          version: WORKLOAD_STORAGE_VERSION + 99,
          workloads: DEFAULT_WORKLOAD_LINES,
        }),
      ),
    ).toBeNull();
    expect(
      deserializeWorkloads(
        JSON.stringify({
          version: WORKLOAD_STORAGE_VERSION,
          workloads: [
            {
              ...DEFAULT_WORKLOAD_LINES[0],
              requestsPerMonth: -500,
            },
          ],
        }),
      ),
    ).toBeNull();
  });
});
