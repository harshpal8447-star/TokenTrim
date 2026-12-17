"use client";

import { Copy, Trash2 } from "lucide-react";
import { calculateMonthlyTokenCost } from "@/lib/cost-engine";
import { formatTokenPrice, formatUsd } from "@/lib/format";
import {
  getModelById,
  getModelsByProvider,
  PROVIDERS,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPE_LABELS,
} from "@/lib/models";
import {
  PROVIDER_IDS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type InferredFieldName,
  type ModelCatalogTier,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
  type WorkloadLineInput,
} from "@/types/workload";

const CATALOG_TIER_LABELS: Record<ModelCatalogTier, string> = {
  flagship: "Flagship",
  "mid-tier": "Mid-tier",
  smallest: "Smallest",
};

const QUALITY_HINTS: Record<QualityRequirement, string> = {
  must_stay_frontier: "Top benchmark parity only",
  good_enough: "Strong mid-tier quality",
  cheapest_that_works: "Lowest-cost eligible model",
};

interface WorkloadLineCardProps {
  line: WorkloadLineInput;
  index: number;
  canRemove: boolean;
  canDuplicate: boolean;
  fieldErrors?: Record<string, string>;
  onChange: (updated: WorkloadLineInput) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

function InferredBadge({
  field,
  inferredFields,
}: {
  field: InferredFieldName;
  inferredFields?: InferredFieldName[];
}) {
  if (!inferredFields?.includes(field)) return null;
  return (
    <span className="ml-1.5 inline-flex items-center rounded border border-[#00F0FF]/35 bg-[#00F0FF]/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#00F0FF]">
      Inferred
    </span>
  );
}

function clearInferredFlag(
  inferredFields: InferredFieldName[] | undefined,
  field: InferredFieldName,
): InferredFieldName[] | undefined {
  if (!inferredFields || !inferredFields.includes(field)) return inferredFields;
  const next = inferredFields.filter((item) => item !== field);
  return next.length > 0 ? next : undefined;
}

export function WorkloadLineCard({
  line,
  index,
  canRemove,
  canDuplicate,
  fieldErrors = {},
  onChange,
  onDuplicate,
  onRemove,
}: WorkloadLineCardProps) {
  const providerModels = getModelsByProvider(line.provider);
  const currentModel = getModelById(line.modelId) ?? providerModels[0];

  const estimatedMonthlyBaseline = currentModel
    ? calculateMonthlyTokenCost(
        currentModel,
        Math.max(0, line.requestsPerMonth),
        Math.max(0, line.avgInputTokens),
        Math.max(0, line.avgOutputTokens),
      )
    : 0;

  const prefixPct = Math.round(line.repeatedPrefixShare * 100);
  const batchPct = Math.round(line.batchShare * 100);

  const idPrefix = `workload-${line.id}`;

  function handleProviderChange(nextProvider: ProviderId) {
    const models = getModelsByProvider(nextProvider);
    const nextModel = models[0];
    onChange({
      ...line,
      provider: nextProvider,
      modelId: nextModel ? nextModel.id : line.modelId,
      inferredFields: clearInferredFlag(
        clearInferredFlag(line.inferredFields, "provider"),
        "modelId",
      ),
    });
  }

  function handleNumericChange(
    field: "requestsPerMonth" | "avgInputTokens" | "avgOutputTokens",
    rawValue: string,
  ) {
    if (rawValue.trim() === "") {
      onChange({
        ...line,
        [field]: 0,
        inferredFields: clearInferredFlag(line.inferredFields, field),
      });
      return;
    }
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    onChange({
      ...line,
      [field]: Math.max(0, parsed),
      inferredFields: clearInferredFlag(line.inferredFields, field),
    });
  }

  function handleSharePercentChange(
    field: "repeatedPrefixShare" | "batchShare",
    rawPercent: number,
  ) {
    const clampedPct = Number.isFinite(rawPercent)
      ? Math.min(100, Math.max(0, Math.round(rawPercent)))
      : 0;
    onChange({
      ...line,
      [field]: clampedPct / 100,
      inferredFields: clearInferredFlag(line.inferredFields, field),
    });
  }

  const inputBaseClasses =
    "w-full rounded-lg border border-slate-700/80 bg-[#0B0D12] px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors hover:border-slate-600 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40";

  return (
    <section
      aria-labelledby={`${idPrefix}-heading`}
      className="rounded-2xl border border-slate-800/90 bg-[#11131A] p-4 shadow-lg shadow-black/20 transition-colors focus-within:border-slate-700 sm:p-6"
    >
      {/* Card Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-2.5">
          <span
            id={`${idPrefix}-heading`}
            className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-[#2563EB]/15 px-2 font-mono text-xs font-semibold text-[#60A5FA] ring-1 ring-inset ring-[#2563EB]/30"
          >
            Line {index + 1}
          </span>
          <span className="font-mono text-xs text-slate-400">
            Baseline est.{" "}
            <strong className="font-semibold text-slate-100">
              {formatUsd(estimatedMonthlyBaseline)}/mo
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDuplicate}
            disabled={!canDuplicate}
            aria-label={`Duplicate workload line ${index + 1}: ${line.name}`}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Duplicate</span>
          </button>

          <button
            type="button"
            onClick={onRemove}
            disabled={!canRemove}
            aria-label={`Remove workload line ${index + 1}: ${line.name}`}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/50 hover:bg-rose-950/40 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Remove</span>
          </button>
        </div>
      </div>

      {/* AI Extraction Assumptions Banner (Slice 3) */}
      {line.assumptions || (line.inferredFields && line.inferredFields.length > 0) ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#00F0FF]/25 bg-[#00F0FF]/[0.06] px-3.5 py-2.5 text-xs text-slate-200">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 inline-flex shrink-0 rounded border border-[#00F0FF]/40 bg-[#00F0FF]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#00F0FF]">
              AI Inferred
            </span>
            <p className="text-slate-200">
              {line.assumptions ??
                "Fields marked Inferred were estimated from your plain-English description. Review and adjust as needed."}
            </p>
          </div>
        </div>
      ) : null}

      {/* Line Name */}
      <div className="mb-5">
        <label
          htmlFor={`${idPrefix}-name`}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
        >
          Workload Name / Description
        </label>
        <input
          id={`${idPrefix}-name`}
          type="text"
          value={line.name}
          maxLength={120}
          placeholder="e.g., Customer Support Chat Bot, Nightly Ticket Tagging"
          aria-invalid={Boolean(fieldErrors.name)}
          aria-describedby={fieldErrors.name ? `${idPrefix}-name-err` : undefined}
          onChange={(e) => onChange({ ...line, name: e.target.value })}
          className={inputBaseClasses}
        />
        {fieldErrors.name ? (
          <p
            id={`${idPrefix}-name-err`}
            role="alert"
            className="mt-1.5 text-xs text-rose-400"
          >
            {fieldErrors.name}
          </p>
        ) : null}
      </div>

      {/* Provider & Model Row */}
      <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label
            htmlFor={`${idPrefix}-provider`}
            className="mb-1.5 flex items-center text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Current Provider
            <InferredBadge field="provider" inferredFields={line.inferredFields} />
          </label>
          <select
            id={`${idPrefix}-provider`}
            value={line.provider}
            onChange={(e) => handleProviderChange(e.target.value as ProviderId)}
            className={inputBaseClasses}
          >
            {PROVIDER_IDS.map((providerId) => (
              <option key={providerId} value={providerId}>
                {PROVIDERS[providerId].name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-model`}
            className="mb-1.5 flex items-center text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Current Model
            <InferredBadge field="modelId" inferredFields={line.inferredFields} />
          </label>
          <select
            id={`${idPrefix}-model`}
            value={line.modelId}
            aria-describedby={`${idPrefix}-model-meta`}
            onChange={(e) =>
              onChange({
                ...line,
                modelId: e.target.value,
                inferredFields: clearInferredFlag(line.inferredFields, "modelId"),
              })
            }
            className={inputBaseClasses}
          >
            {providerModels.map((model) => (
              <option key={model.id} value={model.id}>
                {model.name} ({CATALOG_TIER_LABELS[model.catalogTier]} ·{" "}
                {formatTokenPrice(model.inputPricePer1M)} /{" "}
                {formatTokenPrice(model.outputPricePer1M)} per 1M)
              </option>
            ))}
          </select>
          {currentModel ? (
            <div
              id={`${idPrefix}-model-meta`}
              className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-400"
            >
              <span className="font-mono text-slate-300">
                In {formatTokenPrice(currentModel.inputPricePer1M)} · Out{" "}
                {formatTokenPrice(currentModel.outputPricePer1M)} / 1M
              </span>
              <span
                className={
                  currentModel.supportsCaching
                    ? "rounded bg-emerald-500/10 px-1.5 py-0.5 text-emerald-300"
                    : "rounded bg-slate-800 px-1.5 py-0.5 text-slate-400"
                }
              >
                {currentModel.supportsCaching ? "Caching ✓" : "No caching"}
              </span>
              <span
                className={
                  currentModel.supportsBatch
                    ? "rounded bg-blue-500/10 px-1.5 py-0.5 text-blue-300"
                    : "rounded bg-slate-800 px-1.5 py-0.5 text-slate-400"
                }
              >
                {currentModel.supportsBatch ? "Batch 50% ✓" : "No batch"}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Volume & Token Counts */}
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor={`${idPrefix}-requests`}
            className="mb-1.5 flex items-center text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Requests / Month
            <InferredBadge
              field="requestsPerMonth"
              inferredFields={line.inferredFields}
            />
          </label>
          <input
            id={`${idPrefix}-requests`}
            type="number"
            inputMode="numeric"
            min={0}
            step={1000}
            value={line.requestsPerMonth}
            aria-invalid={Boolean(fieldErrors.requestsPerMonth)}
            onChange={(e) =>
              handleNumericChange("requestsPerMonth", e.target.value)
            }
            className={`${inputBaseClasses} font-mono`}
          />
          {fieldErrors.requestsPerMonth ? (
            <p role="alert" className="mt-1 text-xs text-rose-400">
              {fieldErrors.requestsPerMonth}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-input-tokens`}
            className="mb-1.5 flex items-center text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Avg Input Tokens
            <InferredBadge
              field="avgInputTokens"
              inferredFields={line.inferredFields}
            />
          </label>
          <input
            id={`${idPrefix}-input-tokens`}
            type="number"
            inputMode="numeric"
            min={0}
            step={100}
            value={line.avgInputTokens}
            aria-invalid={Boolean(fieldErrors.avgInputTokens)}
            onChange={(e) =>
              handleNumericChange("avgInputTokens", e.target.value)
            }
            className={`${inputBaseClasses} font-mono`}
          />
          {fieldErrors.avgInputTokens ? (
            <p role="alert" className="mt-1 text-xs text-rose-400">
              {fieldErrors.avgInputTokens}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-output-tokens`}
            className="mb-1.5 flex items-center text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Avg Output Tokens
            <InferredBadge
              field="avgOutputTokens"
              inferredFields={line.inferredFields}
            />
          </label>
          <input
            id={`${idPrefix}-output-tokens`}
            type="number"
            inputMode="numeric"
            min={0}
            step={50}
            value={line.avgOutputTokens}
            aria-invalid={Boolean(fieldErrors.avgOutputTokens)}
            onChange={(e) =>
              handleNumericChange("avgOutputTokens", e.target.value)
            }
            className={`${inputBaseClasses} font-mono`}
          />
          {fieldErrors.avgOutputTokens ? (
            <p role="alert" className="mt-1 text-xs text-rose-400">
              {fieldErrors.avgOutputTokens}
            </p>
          ) : null}
        </div>
      </div>

      {/* Task Type & Quality Requirement */}
      <div className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <label
            htmlFor={`${idPrefix}-task`}
            className="mb-1.5 flex items-center text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Task Type
            <InferredBadge field="taskType" inferredFields={line.inferredFields} />
          </label>
          <select
            id={`${idPrefix}-task`}
            value={line.taskType}
            onChange={(e) =>
              onChange({
                ...line,
                taskType: e.target.value as TaskType,
                inferredFields: clearInferredFlag(line.inferredFields, "taskType"),
              })
            }
            className={inputBaseClasses}
          >
            {TASK_TYPES.map((task) => (
              <option key={task} value={task}>
                {TASK_TYPE_LABELS[task]}
              </option>
            ))}
          </select>
        </div>

        <fieldset className="lg:col-span-8">
          <legend className="mb-1.5 flex items-center text-xs font-semibold uppercase tracking-wider text-slate-300">
            Quality Requirement
            <InferredBadge
              field="qualityRequirement"
              inferredFields={line.inferredFields}
            />
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {QUALITY_REQUIREMENTS.map((req) => {
              const radioId = `${idPrefix}-quality-${req}`;
              const checked = line.qualityRequirement === req;
              return (
                <div key={req} className="relative">
                  <input
                    id={radioId}
                    type="radio"
                    name={`${idPrefix}-quality`}
                    value={req}
                    checked={checked}
                    onChange={() =>
                      onChange({
                        ...line,
                        qualityRequirement: req,
                        inferredFields: clearInferredFlag(
                          line.inferredFields,
                          "qualityRequirement",
                        ),
                      })
                    }
                    className="peer sr-only"
                  />
                  <label
                    htmlFor={radioId}
                    className={`flex min-h-[44px] cursor-pointer flex-col justify-center rounded-lg border px-3 py-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#00F0FF] ${
                      checked
                        ? "border-[#2563EB] bg-[#2563EB]/15 text-slate-50"
                        : "border-slate-700/80 bg-[#0B0D12] text-slate-300 hover:border-slate-600"
                    }`}
                  >
                    <span className="text-xs font-semibold leading-snug">
                      {QUALITY_REQUIREMENT_LABELS[req]}
                    </span>
                    <span className="text-[11px] leading-tight text-slate-400">
                      {QUALITY_HINTS[req]}
                    </span>
                  </label>
                </div>
              );
            })}
          </div>
        </fieldset>
      </div>

      {/* Repeated Prefix Share & Batch Share Sliders */}
      <div className="grid grid-cols-1 gap-5 rounded-xl border border-slate-800/80 bg-[#0B0D12]/80 p-4 md:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <label
              htmlFor={`${idPrefix}-prefix-range`}
              className="flex items-center text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Repeated Prefix Share
              <InferredBadge
                field="repeatedPrefixShare"
                inferredFields={line.inferredFields}
              />
            </label>
            <div className="flex items-center gap-1">
              <input
                id={`${idPrefix}-prefix-num`}
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={prefixPct}
                aria-label={`Repeated prefix share percentage for ${line.name}`}
                onChange={(e) =>
                  handleSharePercentChange(
                    "repeatedPrefixShare",
                    Number(e.target.value),
                  )
                }
                className="w-16 rounded-md border border-slate-700 bg-[#11131A] px-2 py-1 text-right font-mono text-xs font-semibold text-[#00F0FF] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
              />
              <span className="font-mono text-xs text-slate-400">%</span>
            </div>
          </div>
          <input
            id={`${idPrefix}-prefix-range`}
            type="range"
            min={0}
            max={100}
            step={1}
            value={prefixPct}
            aria-describedby={`${idPrefix}-prefix-help`}
            onChange={(e) =>
              handleSharePercentChange(
                "repeatedPrefixShare",
                Number(e.target.value),
              )
            }
            className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-[#00F0FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
          />
          <p
            id={`${idPrefix}-prefix-help`}
            className="mt-1.5 text-xs text-slate-400"
          >
            Share of input tokens repeated across calls (system prompt / shared
            docs) for prompt caching.
          </p>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <label
              htmlFor={`${idPrefix}-batch-range`}
              className="flex items-center text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Batch-Eligible Share
              <InferredBadge
                field="batchShare"
                inferredFields={line.inferredFields}
              />
            </label>
            <div className="flex items-center gap-1">
              <input
                id={`${idPrefix}-batch-num`}
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={batchPct}
                aria-label={`Batch-eligible share percentage for ${line.name}`}
                onChange={(e) =>
                  handleSharePercentChange("batchShare", Number(e.target.value))
                }
                className="w-16 rounded-md border border-slate-700 bg-[#11131A] px-2 py-1 text-right font-mono text-xs font-semibold text-[#10B981] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
              />
              <span className="font-mono text-xs text-slate-400">%</span>
            </div>
          </div>
          <input
            id={`${idPrefix}-batch-range`}
            type="range"
            min={0}
            max={100}
            step={1}
            value={batchPct}
            aria-describedby={`${idPrefix}-batch-help`}
            onChange={(e) =>
              handleSharePercentChange("batchShare", Number(e.target.value))
            }
            className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-[#10B981] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
          />
          <p
            id={`${idPrefix}-batch-help`}
            className="mt-1.5 text-xs text-slate-400"
          >
            Share of requests that can wait up to 24 hours for async batch or
            off-peak 50% pricing.
          </p>
        </div>
      </div>
    </section>
  );
}
