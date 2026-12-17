"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  Mail,
  X,
} from "lucide-react";
import { formatUsd } from "@/lib/format";
import type { LeadIntent } from "@/lib/supabase";
import {
  MONTHLY_SPEND_BANDS,
  type MonthlySpendBand,
  type OptimizationReport,
  type WorkloadLineInput,
} from "@/types/workload";

const SPEND_BAND_LABELS: Record<MonthlySpendBand, string> = {
  under_1k: "Under $1,000 / mo",
  "1k_to_5k": "$1,000 – $5,000 / mo",
  "5k_to_25k": "$5,000 – $25,000 / mo",
  "25k_to_100k": "$25,000 – $100,000 / mo",
  over_100k: "Over $100,000 / mo",
};

interface SaveReportModalProps {
  isOpen: boolean;
  intent: LeadIntent;
  report: OptimizationReport;
  workloads: WorkloadLineInput[];
  onClose: () => void;
}

interface SaveApiResponse {
  ok: boolean;
  id?: string;
  sharePath?: string;
  shareUrl?: string;
  emailSent?: boolean;
  emailStatus?: "sent" | "not_configured" | "provider_error";
  message?: string;
}

function getModalCopy(intent: LeadIntent, report: OptimizationReport) {
  if (intent === "book_call") {
    return {
      badge: "Meterline Optimization Review",
      title: `Capture ${formatUsd(report.annualSavings)}/yr with Meterline`,
      subtitle:
        "We'll email your deterministic report, generate a PII-free share link for your team, and follow up to walk through committed capacity & routing.",
      submitLabel: "Send Report & Request Call",
    };
  }
  if (intent === "price_drop_alert") {
    return {
      badge: "Stack Price-Drop Alert",
      title: "Notify me when prices drop for my stack",
      subtitle:
        "Save your current benchmark snapshot and get alerted when a cheaper model reaches your quality bar.",
      submitLabel: "Subscribe & Get Share Link",
    };
  }
  return {
    badge: "Save & Share Report",
    title: "Email & share your TokenTrim report",
    subtitle:
      "Receive this breakdown in your inbox and unlock a clean public URL you can share on Slack, X, or LinkedIn.",
    submitLabel: "Save & Generate Share Link",
  };
}

export function SaveReportModal({
  isOpen,
  intent,
  report,
  workloads,
  onClose,
}: SaveReportModalProps) {
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [monthlySpendBand, setMonthlySpendBand] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedResult, setSavedResult] = useState<{
    id: string;
    sharePath: string;
    shareUrl: string;
    emailSent: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);
    setSavedResult(null);
    setCopied(false);

    const timer = window.setTimeout(() => {
      emailInputRef.current?.focus();
    }, 30);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, intent, onClose]);

  if (!isOpen) return null;

  const copy = getModalCopy(intent, report);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage("Please enter a valid work email address.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          companyName: companyName.trim() || undefined,
          role: role.trim() || undefined,
          monthlySpendBand: monthlySpendBand || undefined,
          intent,
          workloads,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | SaveApiResponse
        | null;

      if (!response.ok || !data?.ok || !data.id || !data.sharePath) {
        setErrorMessage(
          data?.message ?? "Could not save your report right now. Please try again.",
        );
        return;
      }

      const resolvedUrl =
        data.shareUrl ??
        (typeof window !== "undefined"
          ? `${window.location.origin}${data.sharePath}`
          : data.sharePath);

      setSavedResult({
        id: data.id,
        sharePath: data.sharePath,
        shareUrl: resolvedUrl,
        emailSent: Boolean(data.emailSent),
      });
    } catch {
      setErrorMessage("Network error saving your report. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCopyLink() {
    if (!savedResult) return;
    try {
      await navigator.clipboard.writeText(savedResult.shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback: user can still copy directly from the read-only input
    }
  }

  const inputClasses =
    "w-full rounded-xl border border-slate-700/80 bg-[#0B0D12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-400 transition-colors hover:border-slate-600 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-report-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-700/90 bg-[#11131A] p-6 shadow-2xl shadow-black/60">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#0B0D12] text-slate-400 transition-colors hover:border-slate-700 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {savedResult ? (
          <div className="space-y-5">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/40 bg-[#10B981]/15 px-3 py-1 text-xs font-semibold text-[#34D399]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Report Saved &amp; Ready to Share
              </span>
              <h3
                id="save-report-modal-title"
                className="mt-3 text-xl font-extrabold tracking-tight text-slate-50"
              >
                Your shareable TokenTrim link is live
              </h3>
              <p className="mt-1.5 text-sm text-slate-300">
                {savedResult.emailSent
                  ? "We emailed a copy with this link to your inbox. Your public page strips your email, company name, role, and spend band."
                  : "Your PII-free public report link is ready below. (Email delivery is paused until Resend is configured on this deployment.)"}
              </p>
            </div>

            <div>
              <label
                htmlFor="generated-share-url"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Public Share URL (Zero PII)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="generated-share-url"
                  type="text"
                  readOnly
                  value={savedResult.shareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className={`${inputClasses} font-mono text-xs text-[#67F7FF]`}
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Copy Share Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
              <Link
                href={savedResult.sharePath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#00F0FF]/40 bg-[#00F0FF]/10 px-4 py-2 text-xs font-semibold text-[#67F7FF] transition-colors hover:bg-[#00F0FF]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
              >
                <span>Open Public Report</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-600 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="pr-8">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2563EB]/40 bg-[#2563EB]/15 px-3 py-1 text-xs font-semibold text-[#93C5FD]">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {copy.badge}
              </span>
              <h3
                id="save-report-modal-title"
                className="mt-3 text-xl font-extrabold tracking-tight text-slate-50"
              >
                {copy.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {copy.subtitle}
              </p>
            </div>

            {errorMessage ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/35 px-3.5 py-2.5 text-xs text-rose-200"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
                  aria-hidden="true"
                />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="lead-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-200"
              >
                Work Email <span className="text-rose-400">*</span>
              </label>
              <input
                ref={emailInputRef}
                id="lead-email"
                type="email"
                required
                autoComplete="email"
                maxLength={254}
                placeholder="alex@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClasses}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="lead-company"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
                >
                  Company Name{" "}
                  <span className="font-normal lowercase text-slate-400">
                    (optional)
                  </span>
                </label>
                <input
                  id="lead-company"
                  type="text"
                  autoComplete="organization"
                  maxLength={120}
                  placeholder="Acme AI"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className={inputClasses}
                />
              </div>

              <div>
                <label
                  htmlFor="lead-role"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
                >
                  Role{" "}
                  <span className="font-normal lowercase text-slate-400">
                    (optional)
                  </span>
                </label>
                <input
                  id="lead-role"
                  type="text"
                  autoComplete="organization-title"
                  maxLength={100}
                  placeholder="Staff Engineer, CTO..."
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className={inputClasses}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="lead-spend-band"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Monthly LLM Spend Band{" "}
                <span className="font-normal lowercase text-slate-400">
                  (optional)
                </span>
              </label>
              <select
                id="lead-spend-band"
                value={monthlySpendBand}
                onChange={(e) => setMonthlySpendBand(e.target.value)}
                className={inputClasses}
              >
                <option value="">Select spend band (optional)</option>
                {MONTHLY_SPEND_BANDS.map((band) => (
                  <option key={band} value={band}>
                    {SPEND_BAND_LABELS[band]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-slate-800 bg-[#0B0D12]/80 px-3 py-2.5 text-[11px] leading-relaxed text-slate-400">
              <Lock
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]"
                aria-hidden="true"
              />
              <span>
                Public <code className="font-mono text-slate-300">/report/[id]</code>{" "}
                URLs strip your email, company name, role, and spend band at the
                database query level. Only workloads, models, and savings are
                shared.
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-700/80 px-4 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-600 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                aria-busy={isSubmitting}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-[#2563EB]/25 transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>{copy.submitLabel}</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
