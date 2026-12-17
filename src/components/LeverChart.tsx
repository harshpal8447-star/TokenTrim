"use client";

import { formatPercent, formatUsd } from "@/lib/format";
import type { LeverBreakdown } from "@/types/workload";

interface LeverChartProps {
  levers: LeverBreakdown;
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  totalMonthlySavings: number;
  committedCapacityEligible: boolean;
  committedCapacityMinSpendUsd: number;
}

interface LeverRowMeta {
  key: keyof LeverBreakdown;
  step: number;
  label: string;
  description: string;
  barColor: string;
  dotColor: string;
  textColor: string;
}

const LEVER_ROWS: readonly LeverRowMeta[] = [
  {
    key: "modelDowngrade",
    step: 1,
    label: "Model Downgrade",
    description:
      "Switching to the cheapest catalog model meeting your task quality bar",
    barColor: "#2563EB",
    dotColor: "bg-[#2563EB]",
    textColor: "text-[#60A5FA]",
  },
  {
    key: "promptCaching",
    step: 2,
    label: "Prompt Caching",
    description:
      "85% cache hit rate on repeated input prefixes on the active surviving model",
    barColor: "#00F0FF",
    dotColor: "bg-[#00F0FF]",
    textColor: "text-[#00F0FF]",
  },
  {
    key: "batchPricing",
    step: 3,
    label: "Batch Pricing",
    description:
      "~50% async batch or off-peak discount applied after prompt caching",
    barColor: "#10B981",
    dotColor: "bg-[#10B981]",
    textColor: "text-[#34D399]",
  },
  {
    key: "routingSplit",
    step: 4,
    label: "Routing Split",
    description:
      "Routing 30% of easy classification/extraction traffic to a smallest model",
    barColor: "#8B5CF6",
    dotColor: "bg-[#8B5CF6]",
    textColor: "text-[#A78BFA]",
  },
  {
    key: "committedCapacity",
    step: 5,
    label: "Committed Capacity (Meterline 20%)",
    description:
      "Assumed flat 20% Meterline discount on post-optimization spend",
    barColor: "#F59E0B",
    dotColor: "bg-[#F59E0B]",
    textColor: "text-[#FBBF24]",
  },
];

export function LeverChart({
  levers,
  currentMonthlySpend,
  optimizedMonthlySpend,
  totalMonthlySavings,
  committedCapacityEligible,
  committedCapacityMinSpendUsd,
}: LeverChartProps) {
  const maxLeverValue = Math.max(
    ...LEVER_ROWS.map((row) => levers[row.key]),
    0,
  );

  // Build stacked SVG segments for proportion overview
  const segments = LEVER_ROWS.reduce<
    Array<LeverRowMeta & { value: number; pct: number; xPct: number }>
  >((acc, row) => {
    const value = levers[row.key];
    const pct = totalMonthlySavings > 0 ? (value / totalMonthlySavings) * 100 : 0;
    const prev = acc[acc.length - 1];
    const xPct = prev ? prev.xPct + prev.pct : 0;
    acc.push({ ...row, value, pct, xPct });
    return acc;
  }, []);

  return (
    <section
      aria-labelledby="lever-chart-heading"
      className="rounded-2xl border border-slate-800/90 bg-[#11131A] p-5 shadow-lg shadow-black/25 sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3
            id="lever-chart-heading"
            className="text-base font-bold tracking-tight text-slate-50 sm:text-lg"
          >
            Savings Breakdown by Optimization Lever
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Applied sequentially on the active surviving model — zero
            double-counting between levers.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0B0D12] px-3.5 py-2 text-right font-mono">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">
            Total Monthly Savings
          </div>
          <div className="text-base font-bold text-[#34D399]">
            {formatUsd(totalMonthlySavings)}
            <span className="text-xs font-normal text-slate-400">/mo</span>
          </div>
        </div>
      </div>

      {totalMonthlySavings <= 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#0B0D12] p-6 text-center">
          <p className="text-sm font-semibold text-slate-200">
            No additional lever savings identified ($0/mo)
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Your current models and configuration already sit at the efficiency
            frontier for the selected quality targets.
          </p>
        </div>
      ) : (
        <>
          {/* Accessible Stacked Proportion SVG */}
          <div className="mb-6">
            <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
              <span>Share of total monthly savings</span>
              <span className="font-mono text-slate-300">
                {formatUsd(currentMonthlySpend)} →{" "}
                <strong className="text-[#34D399]">
                  {formatUsd(optimizedMonthlySpend)}/mo
                </strong>
              </span>
            </div>

            <svg
              role="img"
              aria-label={`Stacked savings contribution chart totaling ${formatUsd(totalMonthlySavings)} per month`}
              viewBox="0 0 1000 28"
              preserveAspectRatio="none"
              className="h-4 w-full overflow-hidden rounded-full bg-slate-800/90"
            >
              <title>
                Savings contribution across Model Downgrade, Prompt Caching,
                Batch Pricing, Routing Split, and Committed Capacity
              </title>
              {segments.map((seg) =>
                seg.pct > 0 ? (
                  <rect
                    key={seg.key}
                    x={seg.xPct * 10}
                    y={0}
                    width={Math.max(seg.pct * 10, 4)}
                    height={28}
                    fill={seg.barColor}
                  />
                ) : null,
              )}
            </svg>
          </div>

          {/* Per-Lever Horizontal Bars */}
          <ul
            aria-label="Savings dollar amount by optimization lever"
            className="space-y-4"
          >
            {LEVER_ROWS.map((row) => {
              const amount = levers[row.key];
              const sharePct =
                totalMonthlySavings > 0
                  ? (amount / totalMonthlySavings) * 100
                  : 0;
              const barWidthPct =
                maxLeverValue > 0 ? (amount / maxLeverValue) * 100 : 0;

              const showFloorNote =
                row.key === "committedCapacity" &&
                !committedCapacityEligible &&
                amount === 0;

              return (
                <li key={row.key} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${row.dotColor}`}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold text-slate-100">
                        <span className="mr-1.5 font-mono text-xs text-slate-400">
                          0{row.step}
                        </span>
                        {row.label}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-2 font-mono">
                      <span
                        className={`text-sm font-bold ${
                          amount > 0 ? row.textColor : "text-slate-400"
                        }`}
                      >
                        {formatUsd(amount)}/mo
                      </span>
                      <span className="w-11 text-right text-xs text-slate-400">
                        {formatPercent(sharePct)}
                      </span>
                    </div>
                  </div>

                  {/* Visual progress meter */}
                  <div
                    role="meter"
                    aria-label={`${row.label} monthly savings`}
                    aria-valuemin={0}
                    aria-valuemax={Math.round(totalMonthlySavings)}
                    aria-valuenow={Math.round(amount)}
                    aria-valuetext={`${formatUsd(amount)} per month (${formatPercent(sharePct)} of total savings)`}
                    className="h-2.5 w-full overflow-hidden rounded-full bg-[#0B0D12] ring-1 ring-inset ring-slate-800"
                  >
                    <div
                      style={{
                        width: amount > 0 ? `${Math.max(barWidthPct, 2)}%` : "0%",
                        backgroundColor: row.barColor,
                      }}
                      className="h-full rounded-full transition-all duration-300"
                    />
                  </div>

                  <p className="text-xs text-slate-400">
                    {showFloorNote
                      ? `Requires ≥ ${formatUsd(committedCapacityMinSpendUsd)}/mo post-optimization spend to qualify for Meterline's assumed flat 20% committed-capacity discount.`
                      : row.description}
                  </p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
