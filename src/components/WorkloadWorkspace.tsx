"use client";

import { useState } from "react";
import {
  PlainEnglishIntake,
  type ExtractedWorkloadPayload,
} from "@/components/PlainEnglishIntake";
import {
  WorkloadForm,
  type ExternalWorkloadExtraction,
} from "@/components/WorkloadForm";
import { PRICING_CHECKED_DATE } from "@/lib/models";

export function WorkloadWorkspace() {
  const [extractedIntake, setExtractedIntake] =
    useState<ExternalWorkloadExtraction | null>(null);

  function handleExtracted(payload: ExtractedWorkloadPayload) {
    setExtractedIntake({
      token: Date.now(),
      workloads: payload.workloads,
      summary: payload.summary,
    });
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

        <WorkloadForm extractedIntake={extractedIntake} />
      </section>
    </div>
  );
}
