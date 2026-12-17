"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Plus,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { WorkloadLineCard } from "@/components/WorkloadLineCard";
import {
  calculateMonthlyTokenCost,
  optimizeWorkloads,
} from "@/lib/cost-engine";
import { formatPercent, formatUsd } from "@/lib/format";
import { getModelById } from "@/lib/models";
import { MAX_WORKLOAD_LINES, WorkloadListSchema } from "@/lib/schemas";
import {
  clearWorkloadsStorage,
  cloneWorkloads,
  createEmptyWorkloadLine,
  DEFAULT_WORKLOAD_LINES,
  EXAMPLE_WORKLOAD_LINES,
  loadWorkloadsFromStorage,
  saveWorkloadsToStorage,
} from "@/lib/storage";
import type { OptimizationReport, WorkloadLineInput } from "@/types/workload";

interface ValidationState {
  summary: string[];
  byLineIndex: Record<number, Record<string, string>>;
}

export interface ExternalWorkloadExtraction {
  token: number;
  workloads: WorkloadLineInput[];
  summary?: string;
}

interface WorkloadFormProps {
  /** Extracted workloads pushed in from PlainEnglishIntake (Slice 3) */
  extractedIntake?: ExternalWorkloadExtraction | null;
  /** Render the lightweight inline preview box (disabled when full ResultsSection is mounted) */
  showInlinePreview?: boolean;
  /** Called whenever the user edits inputs after a calculation */
  onInputsChanged?: () => void;
  /** Called when user clears/resets the form */
  onReset?: () => void;
  /** Callback delivering deterministic report & validated workloads to parent ResultsSection */
  onCalculated?: (
    report: OptimizationReport,
    workloads: WorkloadLineInput[],
  ) => void;
}

const CTA_MODE_LABELS: Record<OptimizationReport["ctaMode"], string> = {
  book_call: "High Savings (> $1,000/mo) → Meterline Call CTA",
  save_report: "Standard Savings ($50–$1,000/mo) → Email & Share Report CTA",
  price_drop_alert:
    "Already Efficient (< $50/mo) → Price-Drop Alert CTA",
};

export function WorkloadForm({
  extractedIntake = null,
  showInlinePreview = true,
  onInputsChanged,
  onReset,
  onCalculated,
}: WorkloadFormProps) {
  // Deterministic initial state matching SSR to prevent React hydration mismatches
  const [workloads, setWorkloads] = useState<WorkloadLineInput[]>(() =>
    cloneWorkloads(DEFAULT_WORKLOAD_LINES),
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved" | "restored">(
    "idle",
  );
  const [intakeSummary, setIntakeSummary] = useState<string | null>(null);
  const [validation, setValidation] = useState<ValidationState | null>(null);
  const [previewReport, setPreviewReport] = useState<OptimizationReport | null>(
    null,
  );
  const [isPreviewStale, setIsPreviewStale] = useState(false);

  const hasMountedRef = useRef(false);
  const skipNextSaveRef = useRef(false);
  const lastAppliedExtractionTokenRef = useRef<number | null>(null);

  // Hydrate persisted workloads strictly on the client after initial mount
  useEffect(() => {
    const stored = loadWorkloadsFromStorage();
    if (stored && stored.length > 0) {
      skipNextSaveRef.current = true;
      setWorkloads(cloneWorkloads(stored));
      setSaveStatus("restored");
    }
    hasMountedRef.current = true;
    setIsHydrated(true);
  }, []);

  // Persist every user edit to localStorage once client hydration completes
  useEffect(() => {
    if (!hasMountedRef.current) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    const ok = saveWorkloadsToStorage(workloads);
    if (ok) {
      setSaveStatus("saved");
    }
  }, [workloads]);

  // Apply AI-extracted workloads for user review without skipping manual editing
  useEffect(() => {
    if (
      !extractedIntake ||
      extractedIntake.token === lastAppliedExtractionTokenRef.current
    ) {
      return;
    }
    lastAppliedExtractionTokenRef.current = extractedIntake.token;
    setWorkloads(cloneWorkloads(extractedIntake.workloads));
    setIntakeSummary(
      extractedIntake.summary ??
        "Workloads populated from your description. Review inferred fields below before calculating savings.",
    );
    setValidation(null);
    setPreviewReport(null);
    setIsPreviewStale(false);
  }, [extractedIntake]);

  const liveBaselineMonthlySpend = useMemo(() => {
    return workloads.reduce((total, line) => {
      const model = getModelById(line.modelId);
      if (!model) return total;
      return (
        total +
        calculateMonthlyTokenCost(
          model,
          Math.max(0, line.requestsPerMonth),
          Math.max(0, line.avgInputTokens),
          Math.max(0, line.avgOutputTokens),
        )
      );
    }, 0);
  }, [workloads]);

  function markEdited() {
    setValidation(null);
    if (previewReport) {
      setIsPreviewStale(true);
    }
    onInputsChanged?.();
  }

  function handleUpdateLine(index: number, updated: WorkloadLineInput) {
    setWorkloads((prev) => {
      const next = [...prev];
      next[index] = updated;
      return next;
    });
    markEdited();
  }

  function handleAddLine() {
    if (workloads.length >= MAX_WORKLOAD_LINES) return;
    setWorkloads((prev) => [
      ...prev,
      createEmptyWorkloadLine(prev.length + 1),
    ]);
    markEdited();
  }

  function handleDuplicateLine(index: number) {
    if (workloads.length >= MAX_WORKLOAD_LINES) return;
    const source = workloads[index];
    if (!source) return;
    const copy: WorkloadLineInput = {
      ...source,
      id: `line-${Date.now()}-${workloads.length + 1}`,
      name: `${source.name} (Copy)`,
      inferredFields: undefined,
    };
    setWorkloads((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
    markEdited();
  }

  function handleRemoveLine(index: number) {
    if (workloads.length <= 1) return;
    setWorkloads((prev) => prev.filter((_, idx) => idx !== index));
    markEdited();
  }

  function handleLoadExample() {
    setWorkloads(cloneWorkloads(EXAMPLE_WORKLOAD_LINES));
    setIntakeSummary(null);
    setValidation(null);
    setPreviewReport(null);
    setIsPreviewStale(false);
    onInputsChanged?.();
  }

  function handleReset() {
    clearWorkloadsStorage();
    skipNextSaveRef.current = true;
    setWorkloads(cloneWorkloads(DEFAULT_WORKLOAD_LINES));
    setSaveStatus("idle");
    setIntakeSummary(null);
    setValidation(null);
    setPreviewReport(null);
    setIsPreviewStale(false);
    onReset?.();
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = WorkloadListSchema.safeParse(workloads);
    if (!parsed.success) {
      const summary: string[] = [];
      const byLineIndex: Record<number, Record<string, string>> = {};

      for (const issue of parsed.error.issues) {
        const [lineIdx, fieldName] = issue.path;
        if (typeof lineIdx === "number" && typeof fieldName === "string") {
          byLineIndex[lineIdx] = byLineIndex[lineIdx] ?? {};
          byLineIndex[lineIdx][fieldName] = issue.message;
          summary.push(`Line ${lineIdx + 1} (${fieldName}): ${issue.message}`);
        } else {
          summary.push(issue.message);
        }
      }

      setValidation({ summary, byLineIndex });
      setPreviewReport(null);
      return;
    }

    const report = optimizeWorkloads(parsed.data);
    console.info("[TokenTrim] Deterministic optimization report:", report);
    setValidation(null);
    setPreviewReport(report);
    setIsPreviewStale(false);
    onCalculated?.(report, parsed.data);
  }

  const totalInferredCount = useMemo(
    () =>
      workloads.reduce(
        (count, line) => count + (line.inferredFields?.length ?? 0),
        0,
      ),
    [workloads],
  );

  return (
    <form
      id="manual-workload-form"
      onSubmit={handleSubmit}
      noValidate
      aria-label="LLM workload cost optimizer form"
      className="space-y-6"
    >
      {/* AI Extraction Review Banner */}
      {intakeSummary ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#00F0FF]/35 bg-[#00F0FF]/[0.08] px-4 py-3 text-xs text-slate-100"
        >
          <p>
            <strong className="font-semibold text-[#00F0FF]">
              Review AI-extracted workloads:
            </strong>{" "}
            {intakeSummary}
            {totalInferredCount > 0
              ? ` (${totalInferredCount} ${
                  totalInferredCount === 1 ? "field" : "fields"
                } marked Inferred — editing any field clears its badge.)`
              : ""}
          </p>
        </div>
      ) : null}
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-[#11131A]/90 px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadExample}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#2563EB]/40 bg-[#2563EB]/15 px-3.5 py-2 text-xs font-semibold text-[#93C5FD] transition-colors hover:border-[#2563EB]/70 hover:bg-[#2563EB]/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Load Example Workload
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/70 px-3.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-600 hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Clear / Reset
          </button>
        </div>

        <div
          aria-live="polite"
          className="flex items-center gap-2 text-xs text-slate-400"
        >
          {isHydrated && saveStatus !== "idle" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {saveStatus === "restored"
                ? "Restored from browser storage"
                : "Auto-saved locally"}
            </span>
          ) : (
            <span className="text-slate-400">
              Persists automatically across reloads
            </span>
          )}
        </div>
      </div>

      {/* Validation Error Summary */}
      {validation ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/35 p-4 text-sm text-rose-200"
        >
          <div className="mb-1.5 flex items-center gap-2 font-semibold text-rose-100">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            Please fix the highlighted workload inputs:
          </div>
          <ul className="list-disc space-y-1 pl-6 text-xs text-rose-200/90">
            {validation.summary.map((message, idx) => (
              <li key={idx}>{message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Workload Line Cards */}
      <div className="space-y-4">
        {workloads.map((line, index) => (
          <WorkloadLineCard
            key={line.id}
            line={line}
            index={index}
            canRemove={workloads.length > 1}
            canDuplicate={workloads.length < MAX_WORKLOAD_LINES}
            fieldErrors={validation?.byLineIndex[index]}
            onChange={(updated) => handleUpdateLine(index, updated)}
            onDuplicate={() => handleDuplicateLine(index)}
            onRemove={() => handleRemoveLine(index)}
          />
        ))}
      </div>

      {/* Add Line + Primary Calculate CTA Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-800/90 bg-[#11131A] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleAddLine}
            disabled={workloads.length >= MAX_WORKLOAD_LINES}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-dashed border-slate-700 bg-[#0B0D12] px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-[#00F0FF]/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4 text-[#00F0FF]" aria-hidden="true" />
            Add Workload Line
            <span className="font-mono text-xs text-slate-400">
              ({workloads.length}/{MAX_WORKLOAD_LINES})
            </span>
          </button>

          <div className="text-xs text-slate-400">
            <div>Current Est. Monthly Spend</div>
            <div className="font-mono text-base font-bold text-slate-100">
              {formatUsd(liveBaselineMonthlySpend)}
              <span className="text-xs font-normal text-slate-400">/mo</span>
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#2563EB]/25 transition-all hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#11131A] active:scale-[0.99]"
        >
          <Calculator className="h-4 w-4" aria-hidden="true" />
          <span>Calculate Savings</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Optional lightweight inline preview when WorkloadForm is rendered standalone */}
      {showInlinePreview && previewReport ? (
        <section
          aria-live="polite"
          aria-label="Deterministic savings calculation preview"
          className="rounded-2xl border border-[#10B981]/35 bg-gradient-to-br from-[#11131A] via-[#11131A] to-[#10B981]/10 p-5 shadow-xl shadow-emerald-950/20"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-[#10B981]/40 bg-[#10B981]/15 px-2.5 py-0.5 text-xs font-semibold text-[#34D399]">
                Engine Output Ready
              </span>
              {isPreviewStale ? (
                <span className="text-xs font-medium text-amber-300">
                  Inputs edited — click Calculate Savings to refresh
                </span>
              ) : null}
            </div>
            <span className="font-mono text-xs text-slate-400">
              {CTA_MODE_LABELS[previewReport.ctaMode]}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-[#0B0D12]/80 p-3.5">
              <div className="text-xs font-medium text-slate-400">
                Current Monthly Spend
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-100">
                {formatUsd(previewReport.currentMonthlySpend)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B0D12]/80 p-3.5">
              <div className="text-xs font-medium text-slate-400">
                Optimized Monthly Spend
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#60A5FA]">
                {formatUsd(previewReport.optimizedMonthlySpend)}
              </div>
            </div>

            <div className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 p-3.5">
              <div className="text-xs font-medium text-emerald-200">
                Estimated Monthly Savings
              </div>
              <div className="mt-1 flex items-baseline gap-2 font-mono text-2xl font-bold text-[#34D399]">
                <span>{formatUsd(previewReport.monthlySavings)}</span>
                <span className="text-xs font-semibold text-emerald-300/90">
                  ({formatPercent(previewReport.savingsPct)} ·{" "}
                  {formatUsd(previewReport.annualSavings)}/yr)
                </span>
              </div>
            </div>
          </div>

          <ul className="mt-4 space-y-2 border-t border-slate-800/80 pt-3 text-xs text-slate-300">
            {previewReport.lines.map((item) => (
              <li
                key={item.lineId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#0B0D12]/60 px-3 py-2"
              >
                <span className="font-medium text-slate-100">
                  {item.lineName}:{" "}
                  <span className="text-slate-400">
                    {item.currentModel.name}
                  </span>{" "}
                  →{" "}
                  <span className="text-[#00F0FF]">
                    {item.recommendedModel.name}
                  </span>
                </span>
                <span className="font-mono font-semibold text-[#34D399]">
                  Save {formatUsd(item.monthlySavings)}/mo
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </form>
  );
}
