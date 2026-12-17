"use client";

import { useState } from "react";
import type { CtaIntent } from "@/components/ConditionalCta";
import {
  PlainEnglishIntake,
  type ExtractedWorkloadPayload,
} from "@/components/PlainEnglishIntake";
import { ResultsSection } from "@/components/ResultsSection";
import { SaveReportModal } from "@/components/SaveReportModal";
import {
  WorkloadForm,
  type ExternalWorkloadExtraction,
} from "@/components/WorkloadForm";
import { PRICING_CHECKED_DATE } from "@/lib/models";
import type { OptimizationReport, WorkloadLineInput } from "@/types/workload";

export function WorkloadWorkspace() {
  const [extractedIntake, setExtractedIntake] =
    useState<ExternalWorkloadExtraction | null>(null);
  const [calculatedReport, setCalculatedReport] =
    useState<OptimizationReport | null>(null);
  const [calculatedWorkloads, setCalculatedWorkloads] = useState<
    WorkloadLineInput[]
  >([]);
  const [isReportStale, setIsReportStale] = useState(false);
  const [modalIntent, setModalIntent] = useState<CtaIntent | null>(null);

  function handleExtracted(payload: ExtractedWorkloadPayload) {
    setExtractedIntake({
      token: Date.now(),
      workloads: payload.workloads,
      summary: payload.summary,
    });
    if (calculatedReport) {
      setIsReportStale(true);
    }
  }

  function handleCalculated(
    report: OptimizationReport,
    workloads: WorkloadLineInput[],
  ) {
    setCalculatedReport(report);
    setCalculatedWorkloads(workloads);
    setIsReportStale(false);

    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        document
          .getElementById("results-section")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  function handleInputsChanged() {
    if (calculatedReport) {
      setIsReportStale(true);
    }
  }

  function handleReset() {
    setCalculatedReport(null);
    setCalculatedWorkloads([]);
    setIsReportStale(false);
    setModalIntent(null);
  }

  function handleEditInputs() {
    if (typeof window !== "undefined") {
      document
        .getElementById("manual-workload-form")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <div>
      <PlainEnglishIntake onExtracted={handleExtracted} />

      <section aria-labelledby="workload-section-title">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="workload-section-title"
            className="text-lg font-bold tracking-tight text-slate-100"
          >
            Review &amp; Configure Your LLM Workloads
          </h2>
          <p className="text-xs text-slate-400">
            Pricing verified {PRICING_CHECKED_DATE} · All cost math runs
            deterministically in your browser
          </p>
        </div>

        <WorkloadForm
          extractedIntake={extractedIntake}
          showInlinePreview={false}
          onInputsChanged={handleInputsChanged}
          onReset={handleReset}
          onCalculated={handleCalculated}
        />
      </section>

      {calculatedReport ? (
        <>
          <ResultsSection
            report={calculatedReport}
            isStale={isReportStale}
            onEditInputs={handleEditInputs}
            onCtaAction={(intent) => setModalIntent(intent)}
          />

          <SaveReportModal
            isOpen={modalIntent !== null}
            intent={modalIntent ?? "save_report"}
            report={calculatedReport}
            workloads={calculatedWorkloads}
            onClose={() => setModalIntent(null)}
          />
        </>
      ) : null}
    </div>
  );
}
