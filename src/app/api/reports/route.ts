import { NextResponse } from "next/server";
import {
  extractClientIp,
  reportSaveRateLimiter,
} from "@/lib/abuse-protection";
import { optimizeWorkloads } from "@/lib/cost-engine";
import { sendReportEmail } from "@/lib/email";
import { LeadSubmissionSchema } from "@/lib/schemas";
import { saveReportAndLead } from "@/lib/supabase";

const MAX_REPORT_BODY_BYTES = 65_536;

function resolveAppOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  try {
    return new URL(request.url).origin;
  } catch {
    return "http://localhost:3000";
  }
}

function errorResponse(
  status: number,
  errorCode: string,
  message: string,
  extraHeaders?: Record<string, string>,
) {
  return NextResponse.json(
    { ok: false, errorCode, message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...extraHeaders,
      },
    },
  );
}

export async function POST(request: Request) {
  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return errorResponse(400, "INVALID_REQUEST", "Could not read request body.");
  }

  if (rawBody.length > MAX_REPORT_BODY_BYTES) {
    return errorResponse(
      413,
      "PAYLOAD_TOO_LARGE",
      "Request payload exceeds the maximum allowed size.",
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return errorResponse(
      400,
      "INVALID_JSON",
      "Request body must be valid JSON.",
    );
  }

  // Normalize snake_case aliases if submitted by API clients alongside camelCase UI payloads
  if (typeof body === "object" && body !== null) {
    const record = body as Record<string, unknown>;
    if (record.companyName === undefined && record.company_name !== undefined) {
      record.companyName = record.company_name;
    }
    if (
      record.monthlySpendBand === undefined &&
      record.monthly_spend_band !== undefined
    ) {
      record.monthlySpendBand = record.monthly_spend_band;
    }
  }

  const parsed = LeadSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const message = firstIssue?.message ?? "Invalid report or lead details.";
    return errorResponse(400, "VALIDATION_ERROR", message);
  }

  // Enforce per-IP rate limiting (15 saves / hour per IP)
  const clientIp = extractClientIp(request);
  const rateCheck = reportSaveRateLimiter.consume(clientIp);
  if (!rateCheck.allowed) {
    return errorResponse(
      429,
      "RATE_LIMITED",
      `Too many report submissions from this network (limit ${rateCheck.limit}/hour). Please try again shortly.`,
      {
        "Retry-After": String(rateCheck.retryAfterSeconds),
        "X-RateLimit-Limit": String(rateCheck.limit),
        "X-RateLimit-Remaining": "0",
      },
    );
  }

  // Re-compute deterministic optimization results strictly on the server so
  // client requests cannot tamper with reported savings figures.
  const deterministicResults = optimizeWorkloads(parsed.data.workloads);

  const saved = await saveReportAndLead({
    workloads: parsed.data.workloads,
    results: deterministicResults,
    email: parsed.data.email,
    companyName: parsed.data.companyName,
    role: parsed.data.role,
    monthlySpendBand: parsed.data.monthlySpendBand,
    intent: parsed.data.intent,
  });

  if (!saved.ok) {
    const status = saved.errorCode === "STORAGE_NOT_CONFIGURED" ? 503 : 502;
    return errorResponse(status, saved.errorCode, saved.message);
  }

  const sharePath = `/report/${saved.reportId}`;
  const shareUrl = `${resolveAppOrigin(request)}${sharePath}`;

  // Transactional email via Resend — gracefully non-blocking on missing/unverified config
  const emailResult = await sendReportEmail({
    to: parsed.data.email,
    reportId: saved.reportId,
    reportUrl: shareUrl,
    report: deterministicResults,
    intent: parsed.data.intent,
  });

  return NextResponse.json(
    {
      ok: true,
      id: saved.reportId,
      sharePath,
      shareUrl,
      createdAt: saved.createdAt,
      emailSent: emailResult.sent,
      emailStatus: emailResult.reason,
      storageMode: saved.storageMode,
    },
    {
      status: 201,
      headers: {
        "Cache-Control": "no-store",
        "X-RateLimit-Limit": String(rateCheck.limit),
        "X-RateLimit-Remaining": String(rateCheck.remaining),
      },
    },
  );
}
