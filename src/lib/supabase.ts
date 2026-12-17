import crypto from "node:crypto";
import { sanitizeReportForPublic } from "@/lib/sanitize-report";
import type {
  MonthlySpendBand,
  OptimizationReport,
  PublicReport,
  StoredReportRecord,
  WorkloadLineInput,
} from "@/types/workload";

export type LeadIntent = "save_report" | "book_call" | "price_drop_alert";

export interface CreateReportAndLeadInput {
  workloads: WorkloadLineInput[];
  results: OptimizationReport;
  email: string;
  companyName?: string;
  role?: string;
  monthlySpendBand?: MonthlySpendBand;
  intent: LeadIntent;
}

export interface CreateReportAndLeadResult {
  ok: true;
  reportId: string;
  createdAt: string;
  storageMode: "supabase" | "dev-memory";
}

export interface StorageErrorResult {
  ok: false;
  errorCode: "STORAGE_NOT_CONFIGURED" | "STORAGE_ERROR";
  message: string;
}

interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
}

interface SupabaseReportRow {
  id: string;
  workloads: WorkloadLineInput[];
  results: OptimizationReport;
  created_at: string;
}

const REPORT_ID_PATTERN = /^[a-zA-Z0-9_-]{6,64}$/;
const SUPABASE_TIMEOUT_MS = 10_000;

// Ephemeral in-memory fallback strictly for non-production local development
// when SUPABASE_URL is not yet configured.
declare global {
  var __tokentrimDevReports: Map<string, PublicReport> | undefined;
}

function getDevReportStore(): Map<string, PublicReport> {
  if (!globalThis.__tokentrimDevReports) {
    globalThis.__tokentrimDevReports = new Map<string, PublicReport>();
  }
  return globalThis.__tokentrimDevReports;
}

export function clearDevReportStoreForTesting(): void {
  globalThis.__tokentrimDevReports?.clear();
}

export function isValidReportId(id: string): boolean {
  return REPORT_ID_PATTERN.test(id);
}

export function generateReportSlug(): string {
  // Short, URL-safe, high-entropy slug (e.g., "tt_a9f3k2m8x1")
  const raw = crypto
    .randomBytes(8)
    .toString("base64url")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 10);
  return `tt_${raw.toLowerCase()}`;
}

export function resolveSupabaseConfig(): SupabaseConfig | null {
  const url = (
    process.env.SUPABASE_URL ??
    process.env.NEXT_PUBLIC_SUPABASE_URL ??
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();

  if (!url || !serviceRoleKey) {
    return null;
  }

  return { url, serviceRoleKey };
}

function supabaseHeaders(serviceRoleKey: string): Record<string, string> {
  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    "Content-Type": "application/json",
  };
}

/**
 * Inserts the PII-free report into `public.reports` and the private lead into
 * `public.leads` using server-side Supabase PostgREST calls.
 */
export async function saveReportAndLead(
  input: CreateReportAndLeadInput,
): Promise<CreateReportAndLeadResult | StorageErrorResult> {
  const reportId = generateReportSlug();
  const createdAt = new Date().toISOString();

  // Strip any PII / internal AI notes before persisting to the public `reports` table
  const sanitized = sanitizeReportForPublic({
    id: reportId,
    createdAt,
    workloads: input.workloads,
    report: input.results,
  } satisfies StoredReportRecord);

  const config = resolveSupabaseConfig();
  if (!config) {
    if (process.env.NODE_ENV === "production") {
      return {
        ok: false,
        errorCode: "STORAGE_NOT_CONFIGURED",
        message:
          "Report storage is not configured on this deployment. Please configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
      };
    }

    getDevReportStore().set(reportId, sanitized);
    return {
      ok: true,
      reportId,
      createdAt,
      storageMode: "dev-memory",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SUPABASE_TIMEOUT_MS);

  try {
    // 1. Insert public report (explicitly contains ONLY id, workloads, results, created_at)
    const reportRes = await fetch(`${config.url}/rest/v1/reports`, {
      method: "POST",
      headers: {
        ...supabaseHeaders(config.serviceRoleKey),
        Prefer: "return=minimal",
      },
      signal: controller.signal,
      body: JSON.stringify({
        id: sanitized.id,
        workloads: sanitized.workloads,
        results: sanitized.report,
        created_at: sanitized.createdAt,
      }),
    });

    if (!reportRes.ok) {
      return {
        ok: false,
        errorCode: "STORAGE_ERROR",
        message: "Failed to save optimization report. Please try again.",
      };
    }

    // 2. Insert private lead record into separate `leads` table (FK -> reports.id)
    const leadRes = await fetch(`${config.url}/rest/v1/leads`, {
      method: "POST",
      headers: {
        ...supabaseHeaders(config.serviceRoleKey),
        Prefer: "return=minimal",
      },
      signal: controller.signal,
      body: JSON.stringify({
        report_id: sanitized.id,
        email: input.email,
        company_name: input.companyName ?? null,
        role: input.role ?? null,
        monthly_spend_band: input.monthlySpendBand ?? null,
        intent: input.intent,
      }),
    });

    if (!leadRes.ok) {
      // Best-effort cleanup so failed lead insert does not leave an orphan report
      await fetch(
        `${config.url}/rest/v1/reports?id=eq.${encodeURIComponent(sanitized.id)}`,
        {
          method: "DELETE",
          headers: supabaseHeaders(config.serviceRoleKey),
        },
      ).catch(() => {});

      return {
        ok: false,
        errorCode: "STORAGE_ERROR",
        message: "Failed to record lead details. Please try again.",
      };
    }

    return {
      ok: true,
      reportId: sanitized.id,
      createdAt: sanitized.createdAt,
      storageMode: "supabase",
    };
  } catch {
    return {
      ok: false,
      errorCode: "STORAGE_ERROR",
      message: "Could not reach report storage right now. Please try again.",
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetches a public report by ID from `public.reports` using an EXPLICIT column
 * list (`id,workloads,results,created_at`) — NEVER `select=*` and NEVER joins
 * or reads `public.leads`. Passes through `sanitizeReportForPublic` as
 * defense-in-depth so PII can never appear in public pages or OG cards.
 */
export async function getPublicReportById(
  id: string,
): Promise<PublicReport | null> {
  if (!isValidReportId(id)) {
    return null;
  }

  const config = resolveSupabaseConfig();
  if (!config) {
    if (process.env.NODE_ENV === "production") {
      return null;
    }
    const localRecord = getDevReportStore().get(id);
    if (!localRecord) return null;
    return sanitizeReportForPublic({
      id: localRecord.id,
      createdAt: localRecord.createdAt,
      workloads: localRecord.workloads,
      report: localRecord.report,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SUPABASE_TIMEOUT_MS);

  try {
    const queryUrl = `${config.url}/rest/v1/reports?id=eq.${encodeURIComponent(
      id,
    )}&select=id,workloads,results,created_at&limit=1`;

    const response = await fetch(queryUrl, {
      method: "GET",
      headers: supabaseHeaders(config.serviceRoleKey),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    const rows = (await response.json()) as SupabaseReportRow[];
    const row = rows[0];
    if (!row || !row.id || !row.workloads || !row.results) {
      return null;
    }

    return sanitizeReportForPublic({
      id: row.id,
      createdAt: row.created_at,
      workloads: row.workloads,
      report: row.results,
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
