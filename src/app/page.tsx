import { Header } from "@/components/Header";
import { WorkloadForm } from "@/components/WorkloadForm";
import { PRICING_CHECKED_DATE } from "@/lib/models";

export default function HomePage() {
  return (
    <div className="relative flex min-h-screen flex-col bg-[#09090B] text-slate-50">
      <a
        href="#workload-calculator"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#2563EB] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:outline-none focus:ring-2 focus:ring-[#00F0FF]"
      >
        Skip to workload calculator
      </a>

      {/* Subtle ambient SaaS top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.16),rgba(16,185,129,0.06)_45%,transparent_75%)]"
      />

      <Header />

      <main
        id="workload-calculator"
        className="relative mx-auto w-full max-w-5xl flex-1 px-4 pb-20 pt-10 sm:px-6 sm:pt-14"
      >
        {/* Hero */}
        <section className="mb-10 max-w-3xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#00F0FF]/30 bg-[#00F0FF]/10 px-3 py-1 text-xs font-semibold tracking-wide text-[#00F0FF]">
            Deterministic Cost Engine · Zero AI Math
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-slate-50 sm:text-5xl sm:leading-[1.1]">
            Cut your LLM bill without{" "}
            <span className="bg-gradient-to-r from-[#60A5FA] via-[#00F0FF] to-[#10B981] bg-clip-text text-transparent">
              cutting quality.
            </span>
          </h1>

          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Model every production workload across OpenAI, Anthropic, Google,
            Mistral, DeepSeek, and open-weight hosts. See exact, non-overlapping
            savings from model downgrade, prompt caching, batching, routing, and
            committed capacity.
          </p>
        </section>

        {/* Multi-Line Workload Input Section */}
        <section aria-labelledby="workload-section-title">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="workload-section-title"
              className="text-lg font-bold tracking-tight text-slate-100"
            >
              Configure Your LLM Workloads
            </h2>
            <p className="text-xs text-slate-400">
              Pricing verified {PRICING_CHECKED_DATE} · All math runs locally in
              your browser
            </p>
          </div>

          <WorkloadForm />
        </section>
      </main>

      <footer className="border-t border-slate-800/80 bg-[#09090B]">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-2 px-4 py-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:px-6">
          <p>
            <strong className="font-semibold text-slate-200">TokenTrim</strong>{" "}
            — Built for Meterline. Deterministic pricing, zero login required.
          </p>
          <p>
            No workload data leaves your browser until you explicitly save or
            share a report.
          </p>
        </div>
      </footer>
    </div>
  );
}
