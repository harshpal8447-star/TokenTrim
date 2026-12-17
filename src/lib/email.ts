import { formatPercent, formatUsd } from "@/lib/format";
import type { LeadIntent } from "@/lib/supabase";
import type { OptimizationReport } from "@/types/workload";

const RESEND_TIMEOUT_MS = 8_000;

export interface SendReportEmailInput {
  to: string;
  reportId: string;
  reportUrl: string;
  report: OptimizationReport;
  intent: LeadIntent;
}

export interface SendReportEmailResult {
  sent: boolean;
  reason: "sent" | "not_configured" | "provider_error";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildEmailSubject(
  report: OptimizationReport,
  intent: LeadIntent,
): string {
  if (intent === "price_drop_alert" || report.isAlreadyOptimized) {
    return "Your TokenTrim LLM Cost Audit — Stack Efficiency Snapshot";
  }
  if (intent === "book_call") {
    return `Your TokenTrim Report: Save ${formatUsd(report.monthlySavings)}/mo (${formatUsd(report.annualSavings)}/yr)`;
  }
  return `Your TokenTrim Report: Save ${formatUsd(report.monthlySavings)}/mo on LLM Spend`;
}

function buildEmailHtml(input: SendReportEmailInput): string {
  const { report, reportUrl, intent } = input;
  const safeUrl = escapeHtml(reportUrl);

  const introLine =
    intent === "book_call"
      ? "Thanks for requesting an optimization review with Meterline. Here is your shareable deterministic cost report:"
      : intent === "price_drop_alert"
        ? "Your LLM stack is already well-optimized. We saved your snapshot and registered your stack for price-drop alerts:"
        : "Your deterministic LLM cost optimization report is ready. You can share the link below safely — all personal and company details are stripped from the public page.";

  const lineRows = report.lines
    .map(
      (line) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #1e293b;color:#f8fafc;font-weight:600;">${escapeHtml(line.lineName)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #1e293b;color:#94a3b8;">${escapeHtml(line.currentModel.name)} &rarr; <strong style="color:#00f0ff;">${escapeHtml(line.recommendedModel.name)}</strong></td>
        <td style="padding:10px 12px;border-bottom:1px solid #1e293b;color:#34d399;font-family:monospace;text-align:right;font-weight:700;">-${escapeHtml(formatUsd(line.monthlySavings))}/mo</td>
      </tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#09090b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f8fafc;">
    <div style="max-width:600px;margin:0 auto;background-color:#11131a;border:1px solid #1e293b;border-radius:16px;padding:28px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#00f0ff;">
        TokenTrim by Meterline
      </p>
      <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;color:#f8fafc;">
        ${
          report.isAlreadyOptimized
            ? "Your LLM stack is already well-optimized"
            : `Estimated savings: ${escapeHtml(formatUsd(report.monthlySavings))}/mo (${escapeHtml(formatUsd(report.annualSavings))}/yr)`
        }
      </h1>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#cbd5e1;">
        ${escapeHtml(introLine)}
      </p>

      <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px;background-color:#0b0d12;border:1px solid #1e293b;border-radius:12px;">
        <tr>
          <td style="padding:14px;width:33%;">
            <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;">Current Spend</div>
            <div style="margin-top:4px;font-size:18px;font-weight:700;font-family:monospace;color:#f8fafc;">${escapeHtml(formatUsd(report.currentMonthlySpend))}/mo</div>
          </td>
          <td style="padding:14px;width:33%;">
            <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;">Optimized Spend</div>
            <div style="margin-top:4px;font-size:18px;font-weight:700;font-family:monospace;color:#60a5fa;">${escapeHtml(formatUsd(report.optimizedMonthlySpend))}/mo</div>
          </td>
          <td style="padding:14px;width:34%;">
            <div style="font-size:11px;color:#34d399;text-transform:uppercase;">Savings</div>
            <div style="margin-top:4px;font-size:18px;font-weight:700;font-family:monospace;color:#34d399;">${escapeHtml(formatUsd(report.monthlySavings))}/mo (${escapeHtml(formatPercent(report.savingsPct))})</div>
          </td>
        </tr>
      </table>

      <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;font-size:13px;border-collapse:collapse;">
        <thead>
          <tr>
            <th align="left" style="padding:8px 12px;border-bottom:1px solid #334155;color:#94a3b8;font-size:11px;text-transform:uppercase;">Workload</th>
            <th align="left" style="padding:8px 12px;border-bottom:1px solid #334155;color:#94a3b8;font-size:11px;text-transform:uppercase;">Model Change</th>
            <th align="right" style="padding:8px 12px;border-bottom:1px solid #334155;color:#94a3b8;font-size:11px;text-transform:uppercase;">Savings</th>
          </tr>
        </thead>
        <tbody>
          ${lineRows}
        </tbody>
      </table>

      <a href="${safeUrl}" style="display:inline-block;background-color:#2563eb;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 20px;border-radius:10px;">
        View &amp; Share Public Report &rarr;
      </a>

      <p style="margin:20px 0 0;font-size:12px;color:#94a3b8;word-break:break-all;">
        Direct link (PII-free): <a href="${safeUrl}" style="color:#60a5fa;">${safeUrl}</a>
      </p>
    </div>
  </body>
</html>`;
}

/**
 * Sends a transactional summary email via Resend REST API.
 * Gracefully degrades without throwing if RESEND_API_KEY is missing or
 * unverified so report saving and shareable URL generation always succeed.
 */
export async function sendReportEmail(
  input: SendReportEmailInput,
): Promise<SendReportEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, reason: "not_configured" };
  }

  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "TokenTrim by Meterline <onboarding@resend.dev>";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RESEND_TIMEOUT_MS);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        from: fromEmail,
        to: [input.to],
        subject: buildEmailSubject(input.report, input.intent),
        html: buildEmailHtml(input),
      }),
    });

    if (!response.ok) {
      return { sent: false, reason: "provider_error" };
    }

    return { sent: true, reason: "sent" };
  } catch {
    return { sent: false, reason: "provider_error" };
  } finally {
    clearTimeout(timer);
  }
}
