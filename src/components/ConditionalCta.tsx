"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Bell,
  Calendar,
  CheckCircle2,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { formatUsd } from "@/lib/format";
import type { OptimizationReport } from "@/types/workload";

export type CtaIntent = "book_call" | "report_email" | "price_drop_alert";

interface ConditionalCtaProps {
  report: OptimizationReport;
  /** Optional handler hooked up in Slice 5 for lead capture, Resend email, and public share URLs */
  onAction?: (intent: CtaIntent) => void;
}

const SLICE_5_PREVIEW_MESSAGES: Record<CtaIntent, string> = {
  book_call:
    "Meterline call booking & report capture modal will connect to Supabase + Resend in Slice 5.",
  report_email:
    "Email delivery & PII-free shareable /report/[id] links will activate in Slice 5.",
  price_drop_alert:
    "Stack price-drop alert sign-up will connect to Supabase + Resend in Slice 5.",
};

export function ConditionalCta({ report, onAction }: ConditionalCtaProps) {
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);

  function trigger(intent: CtaIntent) {
    if (onAction) {
      setPendingNotice(null);
      onAction(intent);
      return;
    }
    setPendingNotice(SLICE_5_PREVIEW_MESSAGES[intent]);
  }

  // Case 1: High savings (> $1,000/month) -> Prominent Meterline Book a Call CTA
  if (report.ctaMode === "book_call") {
    return (
      <section
        aria-labelledby="cta-book-call-heading"
        className="relative overflow-hidden rounded-2xl border border-[#10B981]/45 bg-gradient-to-br from-[#0F172A] via-[#111827] to-[#064E3B]/45 p-6 shadow-xl shadow-emerald-950/30 sm:p-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#10B981]/15 blur-3xl"
        />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/40 bg-[#10B981]/15 px-3 py-1 text-xs font-semibold text-[#34D399]">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              High-Impact Optimization Opportunity (&gt; $1,000/mo)
            </span>

            <h3
              id="cta-book-call-heading"
              className="mt-3 text-xl font-extrabold tracking-tight text-slate-50 sm:text-2xl"
            >
              Capture {formatUsd(report.annualSavings)}/yr with Meterline&apos;s
              committed capacity &amp; routing gateway
            </h3>

            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              At {formatUsd(report.monthlySavings)}/mo in identified savings, a
              15-minute review with Meterline can validate benchmark parity on
              your live prompts, configure prompt caching &amp; routing with
              zero downtime, and lock in committed-capacity discounts.
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col">
            <button
              type="button"
              onClick={() => trigger("book_call")}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#10B981] px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-[#10B981]/25 transition-all hover:bg-[#34D399] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F172A]"
            >
              <span>Book a Call with Meterline</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => trigger("report_email")}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-600/80 bg-slate-900/70 px-5 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:border-[#00F0FF]/60 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
            >
              <Share2 className="h-4 w-4 text-[#00F0FF]" aria-hidden="true" />
              <span>Save &amp; Share Report</span>
            </button>
          </div>
        </div>

        {pendingNotice ? (
          <p
            role="status"
            aria-live="polite"
            className="relative mt-4 flex items-center gap-2 rounded-xl border border-[#00F0FF]/30 bg-[#0B0D12]/80 px-3.5 py-2.5 text-xs text-slate-200"
          >
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-[#00F0FF]"
              aria-hidden="true"
            />
            <span>{pendingNotice}</span>
          </p>
        ) : null}
      </section>
    );
  }

  // Case 2: Low savings (< $50/month) or already optimized -> Honest efficiency statement + Price-Drop Alert
  if (report.ctaMode === "price_drop_alert") {
    const hasTinySavings = report.monthlySavings >= 0.01;
    return (
      <section
        aria-labelledby="cta-efficient-heading"
        className="rounded-2xl border border-[#00F0FF]/30 bg-gradient-to-br from-[#11131A] via-[#11131A] to-[#00F0FF]/[0.06] p-6 shadow-lg shadow-black/25 sm:p-8"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00F0FF]/35 bg-[#00F0FF]/10 px-3 py-1 text-xs font-semibold text-[#67F7FF]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Already Well-Optimized Stack
            </span>

            <h3
              id="cta-efficient-heading"
              className="mt-3 text-xl font-extrabold tracking-tight text-slate-50 sm:text-2xl"
            >
              Your current LLM setup is already efficient — no fake savings
              here.
            </h3>

            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              {hasTinySavings
                ? `TokenTrim found only ${formatUsd(report.monthlySavings)}/mo in incremental savings for your quality targets — not enough to justify a migration today.`
                : "TokenTrim found $0/mo in additional savings without compromising your quality requirements."}{" "}
              LLM pricing shifts every quarter; sign up and we&apos;ll notify
              you automatically when a cheaper benchmark-equivalent model drops
              for your stack.
            </p>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => trigger("price_drop_alert")}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#00F0FF]/50 bg-[#00F0FF]/15 px-5 py-3 text-sm font-bold text-[#67F7FF] transition-colors hover:bg-[#00F0FF]/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] sm:w-auto"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span>Notify me when prices drop for my stack</span>
            </button>
          </div>
        </div>

        {pendingNotice ? (
          <p
            role="status"
            aria-live="polite"
            className="mt-4 flex items-center gap-2 rounded-xl border border-[#00F0FF]/30 bg-[#0B0D12]/80 px-3.5 py-2.5 text-xs text-slate-200"
          >
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-[#00F0FF]"
              aria-hidden="true"
            />
            <span>{pendingNotice}</span>
          </p>
        ) : null}
      </section>
    );
  }

  // Case 3: Moderate savings ($50 – $1,000/month) -> Clean Save & Share Report CTA
  return (
    <section
      aria-labelledby="cta-save-report-heading"
      className="rounded-2xl border border-[#2563EB]/40 bg-gradient-to-br from-[#11131A] via-[#11131A] to-[#2563EB]/15 p-6 shadow-lg shadow-blue-950/25 sm:p-8"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2563EB]/40 bg-[#2563EB]/15 px-3 py-1 text-xs font-semibold text-[#93C5FD]">
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            Ready to Share With Your Team
          </span>

          <h3
            id="cta-save-report-heading"
            className="mt-3 text-xl font-extrabold tracking-tight text-slate-50 sm:text-2xl"
          >
            Save &amp; share your {formatUsd(report.monthlySavings)}/mo (
            {formatUsd(report.annualSavings)}/yr) optimization plan
          </h3>

          <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
            Generate a clean, PII-free shareable report link for your
            engineering team and email yourself the exact model recommendations,
            caching math, and Top-3 comparisons.
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row lg:flex-col">
          <button
            type="button"
            onClick={() => trigger("report_email")}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-[#2563EB]/25 transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#11131A]"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>Save &amp; Share Report</span>
          </button>

          <button
            type="button"
            onClick={() => trigger("book_call")}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0B0D12] px-4 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-600 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
          >
            <span>Explore Meterline committed capacity</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {pendingNotice ? (
        <p
          role="status"
          aria-live="polite"
          className="mt-4 flex items-center gap-2 rounded-xl border border-[#2563EB]/35 bg-[#0B0D12]/80 px-3.5 py-2.5 text-xs text-slate-200"
        >
          <CheckCircle2
            className="h-4 w-4 shrink-0 text-[#60A5FA]"
            aria-hidden="true"
          />
          <span>{pendingNotice}</span>
        </p>
      ) : null}
    </section>
  );
}
