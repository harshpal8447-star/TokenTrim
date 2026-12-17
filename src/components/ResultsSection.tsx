"use client";

import {
  AlertCircle,
  ArrowUp,
  Layers,
  TrendingDown,
} from "lucide-react";
import {
  ConditionalCta,
  type CtaIntent,
} from "@/components/ConditionalCta";
import { LeverChart } from "@/components/LeverChart";
import { LineResultCard } from "@/components/LineResultCard";
import { formatPercent, formatUsd } from "@/lib/format";
import type { OptimizationReport } from "@/types/workload";

interface ResultsSectionProps {
  report: OptimizationReport;
  isStale?: boolean;
  isPublicView?: boolean;
  onEditInputs?: () => void;
  onCtaAction?: (intent: CtaIntent) => void;
}

const SEQUENTIAL_STEPS = [
  "1. Model Downgrade",
  "2. Prompt Caching (85% hit)",
  "3. Batch Pricing (~50%)",
  "4. Routing Split (30% easy)",
  "5. Committed Capacity (flat 20%)",
] as const;

export function ResultsSection({
  report,
  isStale = false,
  isPublicView = false,
  onEditInputs,
  onCtaAction,
}: ResultsSectionProps) {
  return (
    <section
      id="results-section"
      aria-labelledby="results-heading"
      aria-live="polite"
      className="mt-12 space-y-6 scroll-mt-24 border-t border-slate-800/90 pt-10"
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-1 text-xs font-semibold text-[#34D399]">
            <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
            Deterministic Cost Optimization Report
          </span>
          <h2
            id="results-heading"
            className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-50 sm:text-3xl"
          >
            Your TokenTrim Savings Breakdown
          </h2>
        </div>

        {!isPublicView && onEditInputs ? (
          <button
            type="button"
            onClick={onEditInputs}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#11131A] px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit Workloads</span>
          </button>
        ) : null}
      </div>

      {/* Stale-input reminder if user changed inputs after calculating */}
      {isStale ? (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-amber-950/35 px-4 py-3 text-xs text-amber-100"
        >
          <AlertCircle
            className="h-4 w-4 shrink-0 text-amber-400"
            aria-hidden="true"
          />
          <span>
            You edited your workload inputs above. Click{" "}
            <strong className="font-semibold text-amber-50">
              Calculate Savings
            </strong>{" "}
            to refresh these figures.
          </span>
        </div>
      ) : null}

      {/* 1. Headline Savings KPI Banner (4 scannable cards) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800/90 bg-[#11131A] p-5 shadow-lg shadow-black/20">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Current Monthly Spend
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold tracking-tight text-slate-100">
            {formatUsd(report.currentMonthlySpend)}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {formatUsd(report.currentMonthlySpend * 12)}/yr baseline across{" "}
            {report.lines.length}{" "}
            {report.lines.length === 1 ? "line" : "lines"}
          </div>
        </div>

        <div className="rounded-2xl border border-[#2563EB]/40 bg-gradient-to-b from-[#11131A] to-[#2563EB]/[0.08] p-5 shadow-lg shadow-black/20">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
            Optimized Monthly Spend
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold tracking-tight text-[#60A5FA]">
            {formatUsd(report.optimizedMonthlySpend)}
          </div>
          <div className="mt-1 text-xs text-slate-300">
            {formatUsd(report.optimizedMonthlySpend * 12)}/yr projected spend
          </div>
        </div>

        <div className="rounded-2xl border border-[#10B981]/45 bg-gradient-to-b from-[#11131A] to-[#10B981]/15 p-5 shadow-lg shadow-emerald-950/25">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
              Monthly Savings
            </span>
            {report.savingsPct > 0 ? (
              <span className="rounded-full border border-[#10B981]/50 bg-[#10B981]/20 px-2 py-0.5 font-mono text-xs font-bold text-[#34D399]">
                -{formatPercent(report.savingsPct)}
              </span>
            ) : null}
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold tracking-tight text-[#34D399]">
            {formatUsd(report.monthlySavings)}
          </div>
          <div className="mt-1 text-xs text-emerald-100/80">
            {report.isAlreadyOptimized
              ? "Stack already at efficiency frontier"
              : "Recurring monthly reduction"}
          </div>
        </div>

        <div className="rounded-2xl border border-[#00F0FF]/35 bg-gradient-to-b from-[#11131A] to-[#00F0FF]/[0.08] p-5 shadow-lg shadow-black/20">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#67F7FF]">
            Annual Savings
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold tracking-tight text-[#00F0FF]">
            {formatUsd(report.annualSavings)}
          </div>
          <div className="mt-1 text-xs text-slate-300">
            12-month deterministic projection
          </div>
        </div>
      </div>

      {/* Sequential Methodology & Assumed 20% Committed Capacity Disclosure */}
      <div className="rounded-2xl border border-slate-800/80 bg-[#0E1017] p-4">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-200">
          <Layers className="h-4 w-4 text-[#00F0FF]" aria-hidden="true" />
          <span>Sequential Anti-Double-Counting Order</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {SEQUENTIAL_STEPS.map((stepLabel) => (
            <span
              key={stepLabel}
              className="rounded-lg border border-slate-800 bg-[#11131A] px-2.5 py-1 font-mono text-[11px] text-slate-300"
            >
              {stepLabel}
            </span>
          ))}
        </div>
        <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
          Each lever applies strictly to the surviving active model&apos;s
          remaining cost so discounts never double-count. Meterline&apos;s
          committed-capacity savings are modeled as an{" "}
          <strong className="font-semibold text-slate-200">
            assumed flat 20% off post-optimization list price
          </strong>{" "}
          (for stacks with ≥{" "}
          {formatUsd(report.assumptions.committedCapacityMinSpendUsd)}/mo
          post-optimization spend). Pricing checked{" "}
          {report.assumptions.pricingCheckedDate}.
        </p>
      </div>

      {/* 2. Lever Contribution Chart */}
      <LeverChart
        levers={report.levers}
        currentMonthlySpend={report.currentMonthlySpend}
        optimizedMonthlySpend={report.optimizedMonthlySpend}
        totalMonthlySavings={report.monthlySavings}
        committedCapacityEligible={report.committedCapacityEligible}
        committedCapacityMinSpendUsd={
          report.assumptions.committedCapacityMinSpendUsd
        }
      />

      {/* 3. Conditional CTA (Honest Threshold Logic) */}
      {!isPublicView ? (
        <ConditionalCta report={report} onAction={onCtaAction} />
      ) : null}

      {/* 4. Per-Line Breakdown & Top-3 Model Comparisons */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-bold tracking-tight text-slate-50">
            Per-Workload Breakdown &amp; Top-3 Model Comparisons
          </h3>
          <p className="text-xs text-slate-400">
            {report.lines.length}{" "}
            {report.lines.length === 1 ? "workload analyzed" : "workloads analyzed"}
          </p>
        </div>

        <div className="space-y-5">
          {report.lines.map((line, index) => (
            <LineResultCard key={line.lineId} line={line} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
