import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/reports/route";
import { reportSaveRateLimiter } from "@/lib/abuse-protection";
import { optimizeWorkloads } from "@/lib/cost-engine";
import { LeadSubmissionSchema } from "@/lib/schemas";
import {
  clearDevReportStoreForTesting,
  getPublicReportById,
} from "@/lib/supabase";
import type { WorkloadLineInput } from "@/types/workload";

const SAMPLE_WORKLOADS: WorkloadLineInput[] = [
  {
    id: "w-1",
    name: "Customer Support Chat",
    provider: "openai",
    modelId: "openai:gpt-6-astra",
    requestsPerMonth: 50_000,
    avgInputTokens: 2_200,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.65,
    batchShare: 0,
  },
];

function makeReportRequest(body: unknown, ip = "198.51.100.42"): Request {
  return new Request("http://localhost:3000/api/reports", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("Lead capture schema validation", () => {
  it("rejects malformed emails, oversized fields, and invalid spend bands while accepting email-only leads", () => {
    const badEmail = LeadSubmissionSchema.safeParse({
      email: "not-an-email",
      workloads: SAMPLE_WORKLOADS,
    });
    expect(badEmail.success).toBe(false);

    const longCompany = LeadSubmissionSchema.safeParse({
      email: "eng@acme.io",
      companyName: "C".repeat(121),
      workloads: SAMPLE_WORKLOADS,
    });
    expect(longCompany.success).toBe(false);

    const badBand = LeadSubmissionSchema.safeParse({
      email: "eng@acme.io",
      monthlySpendBand: "millions",
      workloads: SAMPLE_WORKLOADS,
    });
    expect(badBand.success).toBe(false);

    const emailOnly = LeadSubmissionSchema.safeParse({
      email: "eng@acme.io",
      companyName: "",
      role: "   ",
      monthlySpendBand: "",
      intent: "save_report",
      workloads: SAMPLE_WORKLOADS,
    });
    expect(emailOnly.success).toBe(true);
    if (emailOnly.success) {
      expect(emailOnly.data.companyName).toBeUndefined();
      expect(emailOnly.data.role).toBeUndefined();
      expect(emailOnly.data.monthlySpendBand).toBeUndefined();
    }
  });
});

describe("POST /api/reports and PII-free public report retrieval", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    reportSaveRateLimiter.reset();
    clearDevReportStoreForTesting();
    delete process.env.SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
    process.env.NEXT_PUBLIC_APP_URL = "https://tokentrim.dev";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("saves report and lead into separate Supabase tables, sends Resend email, and strips all PII from public report reads", async () => {
    process.env.SUPABASE_URL = "https://demo.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-secret";
    process.env.RESEND_API_KEY = "re_test_key";

    const captured: {
      reportRow: Record<string, unknown> | null;
      leadRow: Record<string, unknown> | null;
      emailPayload: Record<string, unknown> | null;
      publicSelectUrl: string;
    } = {
      reportRow: null,
      leadRow: null,
      emailPayload: null,
      publicSelectUrl: "",
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url === "https://demo.supabase.co/rest/v1/reports" && init?.method === "POST") {
        captured.reportRow = JSON.parse(String(init.body)) as Record<string, unknown>;
        return new Response(null, { status: 201 });
      }

      if (url === "https://demo.supabase.co/rest/v1/leads" && init?.method === "POST") {
        captured.leadRow = JSON.parse(String(init.body)) as Record<string, unknown>;
        return new Response(null, { status: 201 });
      }

      if (url === "https://api.resend.com/emails" && init?.method === "POST") {
        captured.emailPayload = JSON.parse(String(init.body)) as Record<string, unknown>;
        return new Response(JSON.stringify({ id: "email_123" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (url.startsWith("https://demo.supabase.co/rest/v1/reports?id=eq.")) {
        captured.publicSelectUrl = url;
        return new Response(JSON.stringify([captured.reportRow]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      return new Response("Unexpected fetch", { status: 500 });
    });

    const response = await POST(
      makeReportRequest({
        email: "founder@secret-startup.ai",
        companyName: "Secret Startup Inc",
        role: "CTO",
        monthlySpendBand: "5k_to_25k",
        intent: "book_call",
        workloads: SAMPLE_WORKLOADS,
      }),
    );

    const data = await response.json();
    expect(response.status).toBe(201);
    expect(data.ok).toBe(true);
    expect(data.id).toMatch(/^tt_/);
    expect(data.sharePath).toBe(`/report/${data.id}`);
    expect(data.shareUrl).toBe(`https://tokentrim.dev/report/${data.id}`);
    expect(data.emailSent).toBe(true);

    // 1. Verify `reports` insert contains ZERO PII
    expect(captured.reportRow).not.toBeNull();
    const serializedReportRow = JSON.stringify(captured.reportRow);
    expect(serializedReportRow).not.toContain("founder@secret-startup.ai");
    expect(serializedReportRow).not.toContain("Secret Startup Inc");
    expect(serializedReportRow).not.toContain("5k_to_25k");

    // 2. Verify `leads` insert links via report_id and stores lead fields privately
    expect(captured.leadRow).toMatchObject({
      report_id: data.id,
      email: "founder@secret-startup.ai",
      company_name: "Secret Startup Inc",
      role: "CTO",
      monthly_spend_band: "5k_to_25k",
      intent: "book_call",
    });

    // 3. Verify Resend email includes direct report link
    expect(captured.emailPayload).not.toBeNull();
    expect(String(captured.emailPayload?.html)).toContain(data.shareUrl);

    // 4. Verify public report fetch uses explicit column projection (NEVER select=*) and contains zero PII
    const publicReport = await getPublicReportById(data.id);
    expect(captured.publicSelectUrl).toContain(
      "select=id,workloads,results,created_at",
    );
    expect(captured.publicSelectUrl).not.toContain("select=*");
    expect(publicReport).not.toBeNull();

    const serializedPublic = JSON.stringify(publicReport);
    expect(serializedPublic).not.toContain("founder@secret-startup.ai");
    expect(serializedPublic).not.toContain("Secret Startup Inc");
    expect(serializedPublic).not.toContain("email");
    expect(serializedPublic).not.toContain("company_name");
    expect(serializedPublic).not.toContain("companyName");

    const expected = optimizeWorkloads(SAMPLE_WORKLOADS);
    expect(publicReport?.report.monthlySavings).toBe(expected.monthlySavings);
  });

  it("succeeds and returns a shareable URL even when Resend is unconfigured", async () => {
    const response = await POST(
      makeReportRequest({
        email: "dev@example.com",
        intent: "save_report",
        workloads: SAMPLE_WORKLOADS,
      }),
    );
    const data = await response.json();

    expect(response.status).toBe(201);
    expect(data.ok).toBe(true);
    expect(data.emailSent).toBe(false);
    expect(data.emailStatus).toBe("not_configured");
    expect(data.sharePath).toMatch(/^\/report\/tt_/);

    // Public read works cleanly from dev store and strips PII
    const publicReport = await getPublicReportById(data.id);
    expect(publicReport).not.toBeNull();
    expect(JSON.stringify(publicReport)).not.toContain("dev@example.com");
  });

  it("rejects invalid emails with 400 and enforces per-IP rate limiting on /api/reports", async () => {
    const badRes = await POST(
      makeReportRequest({
        email: "invalid-email",
        workloads: SAMPLE_WORKLOADS,
      }),
    );
    expect(badRes.status).toBe(400);

    const ip = "203.0.113.88";
    for (let i = 0; i < 15; i++) {
      const okRes = await POST(
        makeReportRequest(
          { email: "user@example.com", workloads: SAMPLE_WORKLOADS },
          ip,
        ),
      );
      expect(okRes.status).toBe(201);
    }

    const rateLimited = await POST(
      makeReportRequest(
        { email: "user@example.com", workloads: SAMPLE_WORKLOADS },
        ip,
      ),
    );
    expect(rateLimited.status).toBe(429);
    expect(rateLimited.headers.get("Retry-After")).toBeTruthy();
  });

  it("returns null for malformed report IDs without querying Supabase", async () => {
    process.env.SUPABASE_URL = "https://demo.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-secret";
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    expect(await getPublicReportById("../../etc/passwd")).toBeNull();
    expect(await getPublicReportById("a")).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
