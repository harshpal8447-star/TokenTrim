"use client";

import { ArrowRight, Check, Info, Sparkles } from "lucide-react";
import { formatInteger, formatPercent, formatUsd } from "@/lib/format";
import {
  PROVIDERS,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPE_LABELS,
} from "@/lib/models";
import type { LineOptimizationResult, QualityTier } from "@/types/workload";

interface LineResultCardProps {
  line: LineOptimizationResult;
  index: number;
}

const QUALITY_BADGE_CLASSES: Record<QualityTier, string> = {
  frontier:
    "border-[#2563EB]/40 bg-[#2563EB]/15 text-[#93C5FD]",
  mid:
    "border-[#00F0FF]/35 bg-[#00F0FF]/10 text-[#67F7FF]",
  small:
    "border-[#10B981]/35 bg-[#10B981]/10 text-[#34D399]",
};

export function LineResultCard({ line, index }: LineResultCardProps) {
  const switchedModel = line.recommendedModel.id !== line.currentModel.id;
  const activeLevers: Array<{ label: string; amount: number }> = [];

  if (line.levers.modelDowngrade > 0) {
    activeLevers.push({
      label: "Downgrade",
      amount: line.levers.modelDowngrade,
    });
  }
  if (line.levers.promptCaching > 0) {
    activeLevers.push({
      label: "Caching",
      amount: line.levers.promptCaching,
    });
  }
  if (line.levers.batchPricing > 0) {
    activeLevers.push({
      label: "Batch",
      amount: line.levers.batchPricing,
    });
  }
  if (line.levers.routingSplit > 0) {
    activeLevers.push({
      label: "30% Routing",
      amount: line.levers.routingSplit,
    });
  }
  if (line.levers.committedCapacity > 0) {
    activeLevers.push({
      label: "Committed 20%",
      amount: line.levers.committedCapacity,
    });
  }

  return (
    <article
      aria-labelledby={`result-line-${line.lineId}`}
      className="rounded-2xl border border-slate-800/90 bg-[#11131A] p-5 shadow-lg shadow-black/25 sm:p-6"
    >
      {/* Card Header */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-6 items-center rounded-md bg-[#2563EB]/15 px-2 font-mono text-xs font-semibold text-[#60A5FA] ring-1 ring-inset ring-[#2563EB]/30">
              Line {index + 1}
            </span>
            <h4
              id={`result-line-${line.lineId}`}
              className="text-base font-bold text-slate-50"
            >
              {line.lineName}
            </h4>
          </div>
          <p className="mt-1.5 font-mono text-xs text-slate-400">
            {formatInteger(line.requestsPerMonth)} req/mo ·{" "}
            {formatInteger(line.avgInputTokens)} in /{" "}
            {formatInteger(line.avgOutputTokens)} out tokens
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-slate-700/80 bg-[#0B0D12] px-2.5 py-1 font-medium text-slate-300">
            {TASK_TYPE_LABELS[line.taskType]}
          </span>
          <span className="rounded-full border border-slate-700/80 bg-[#0B0D12] px-2.5 py-1 font-medium text-slate-300">
            {QUALITY_REQUIREMENT_LABELS[line.qualityRequirement]}
          </span>
        </div>
      </div>

      {/* Current -> Recommended -> Savings Comparison Grid */}
      <div className="mb-4 grid grid-cols-1 items-stretch gap-3 md:grid-cols-12">
        {/* Current Model */}
        <div className="rounded-xl border border-slate-800 bg-[#0B0D12] p-3.5 md:col-span-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Current Setup
          </div>
          <div className="mt-1 text-sm font-bold text-slate-100">
            {line.currentModel.name}
          </div>
          <div className="text-xs text-slate-400">
            {PROVIDERS[line.currentModel.provider].shortName}
          </div>
          <div className="mt-2 font-mono text-lg font-bold text-slate-200">
            {formatUsd(line.baselineMonthlyCost)}
            <span className="text-xs font-normal text-slate-400">/mo</span>
          </div>
        </div>

        {/* Arrow Connector */}
        <div
          aria-hidden="true"
          className="hidden items-center justify-center md:col-span-1 md:flex"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-[#0B0D12] text-[#00F0FF]">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>

        {/* Recommended Model */}
        <div className="rounded-xl border border-[#2563EB]/40 bg-[#2563EB]/[0.08] p-3.5 md:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#93C5FD]">
              {switchedModel ? "Recommended Switch" : "Recommended Setup"}
            </span>
            {switchedModel ? (
              <Sparkles
                className="h-3.5 w-3.5 text-[#00F0FF]"
                aria-hidden="true"
              />
            ) : null}
          </div>
          <div className="mt-1 text-sm font-bold text-slate-50">
            {line.recommendedModel.name}
          </div>
          <div className="text-xs text-slate-300">
            {PROVIDERS[line.recommendedModel.provider].shortName}
            {line.routedSmallModel
              ? ` + 30% routed to ${line.routedSmallModel.name}`
              : ""}
          </div>
          <div className="mt-2 font-mono text-lg font-bold text-[#60A5FA]">
            {formatUsd(line.optimizedMonthlyCost)}
            <span className="text-xs font-normal text-slate-400">/mo</span>
          </div>
        </div>

        {/* Monthly Savings */}
        <div
          className={`rounded-xl border p-3.5 md:col-span-3 ${
            line.monthlySavings > 0
              ? "border-[#10B981]/40 bg-[#10B981]/10"
              : "border-slate-800 bg-[#0B0D12]"
          }`}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200/90">
            Monthly Savings
          </div>
          <div
            className={`mt-1 font-mono text-xl font-extrabold ${
              line.monthlySavings > 0 ? "text-[#34D399]" : "text-slate-300"
            }`}
          >
            {line.monthlySavings > 0
              ? `-${formatUsd(line.monthlySavings)}`
              : "$0"}
          </div>
          <div className="mt-1 font-mono text-xs text-slate-300">
            {line.monthlySavings > 0
              ? `${formatPercent(line.savingsPct)} off · ${formatUsd(line.annualSavings)}/yr`
              : "Already optimal"}
          </div>
        </div>
      </div>

      {/* One-Sentence Deterministic Reason */}
      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-slate-800/90 bg-[#0B0D12]/80 px-3.5 py-3 text-xs leading-relaxed text-slate-200">
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-[#00F0FF]"
          aria-hidden="true"
        />
        <p>{line.recommendationReason}</p>
      </div>

      {/* Per-Line Active Lever Pills */}
      {activeLevers.length > 0 ? (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Active levers:
          </span>
          {activeLevers.map((lever) => (
            <span
              key={lever.label}
              className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-[#0B0D12] px-2.5 py-0.5 font-mono text-[11px] text-slate-200"
            >
              <span>{lever.label}:</span>
              <strong className="text-[#34D399]">
                -{formatUsd(lever.amount)}
              </strong>
            </span>
          ))}
        </div>
      ) : null}

      {/* Top 3 Model Options Comparison Table */}
      <div>
        <h5 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
          Top 3 Eligible Model Options for {line.lineName}
        </h5>

        <div className="overflow-x-auto rounded-xl border border-slate-800/90 bg-[#0B0D12]">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th scope="col" className="px-3.5 py-2.5">
                  Model
                </th>
                <th scope="col" className="px-3.5 py-2.5">
                  Est. Monthly Price
                </th>
                <th scope="col" className="px-3.5 py-2.5">
                  Quality Tier
                </th>
                <th scope="col" className="px-3.5 py-2.5">
                  Trade-off
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {line.topAlternatives.map((option) => (
                <tr
                  key={option.modelId}
                  className={
                    option.isRecommended
                      ? "bg-[#2563EB]/[0.09]"
                      : "hover:bg-slate-900/40"
                  }
                >
                  <th
                    scope="row"
                    className="whitespace-nowrap px-3.5 py-3 font-semibold text-slate-100"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>{option.modelName}</span>
                      <span className="font-normal text-slate-400">
                        ({option.providerName})
                      </span>
                      {option.isRecommended ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[#10B981]/40 bg-[#10B981]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#34D399]">
                          <Check className="h-2.5 w-2.5" aria-hidden="true" />
                          Best fit
                        </span>
                      ) : null}
                      {option.isCurrent ? (
                        <span className="inline-flex rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-300">
                          Current
                        </span>
                      ) : null}
                    </div>
                  </th>

                  <td className="whitespace-nowrap px-3.5 py-3 font-mono">
                    <div className="font-bold text-slate-100">
                      {formatUsd(option.monthlyCost)}/mo
                    </div>
                    {option.savingsVsCurrent > 0 ? (
                      <div className="text-[11px] text-[#34D399]">
                        Save {formatUsd(option.savingsVsCurrent)} (
                        {formatPercent(option.savingsPct)})
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-400">
                        {option.isCurrent ? "Current baseline" : "No savings"}
                      </div>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-3.5 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        QUALITY_BADGE_CLASSES[option.qualityTier]
                      }`}
                    >
                      {option.qualityLabel}
                    </span>
                  </td>

                  <td className="px-3.5 py-3 leading-relaxed text-slate-300">
                    {option.tradeOff}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] text-slate-400">
          Prices above reflect each candidate model&apos;s own eligible prompt
          caching and batch discounts (before portfolio-level committed capacity
          or routing split).
        </p>
      </div>
    </article>
  );
}
