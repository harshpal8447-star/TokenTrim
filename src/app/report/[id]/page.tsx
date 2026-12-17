import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Calculator, Lock } from "lucide-react";
import { CopyShareButton } from "@/components/CopyShareButton";
import { Header } from "@/components/Header";
import { ResultsSection } from "@/components/ResultsSection";
import { formatPercent, formatUsd } from "@/lib/format";
import { getPublicReportById } from "@/lib/supabase";

interface ReportPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: ReportPageProps): Promise<Metadata> {
  const { id } = await params;
  const publicReport = await getPublicReportById(id);

  if (!publicReport) {
    return {
      title: "Report Not Found — TokenTrim",
      description:
        "This TokenTrim LLM cost optimization report could not be found. Run your own deterministic workload calculation for free.",
    };
  }

  const { report } = publicReport;
  const lineCount = report.lines.length;
  const lineLabel = lineCount === 1 ? "workload" : "workloads";

  const title = report.isAlreadyOptimized
    ? "Well-Optimized LLM Stack — TokenTrim Report"
    : `Save ${formatUsd(report.monthlySavings)}/mo (${formatUsd(report.annualSavings)}/yr) — TokenTrim Report`;

  const description = report.isAlreadyOptimized
    ? `Deterministic LLM cost audit across ${lineCount} ${lineLabel} (${formatUsd(report.currentMonthlySpend)}/mo current spend) — already near the efficiency frontier.`
    : `Cut LLM spend from ${formatUsd(report.currentMonthlySpend)}/mo to ${formatUsd(report.optimizedMonthlySpend)}/mo (-${formatPercent(report.savingsPct)}) across ${lineCount} ${lineLabel}. Deterministic math by TokenTrim.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      url: `/report/${publicReport.id}`,
      siteName: "TokenTrim by Meterline",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

function formatReportDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export default async function PublicReportPage({ params }: ReportPageProps) {
  const { id } = await params;
  const publicReport = await getPublicReportById(id);

  if (!publicReport) {
    notFound();
  }

  const formattedDate = formatReportDate(publicReport.createdAt);

  return (
    <div className="relative flex min-h-screen flex-col bg-[#09090B] text-slate-50">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.14),rgba(37,99,235,0.08)_45%,transparent_75%)]"
      />

      <Header />

      <main className="relative mx-auto w-full max-w-5xl flex-1 px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
        {/* Shared Report Top Bar (strictly zero PII) */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-800/90 bg-[#11131A]/95 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00F0FF]/35 bg-[#00F0FF]/10 px-2.5 py-0.5 text-xs font-semibold text-[#67F7FF]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Public Shared Report · Zero PII
              </span>
              {formattedDate ? (
                <span className="font-mono text-xs text-slate-400">
                  Generated {formattedDate}
                </span>
              ) : null}
            </div>
            <h1 className="mt-2 text-xl font-extrabold tracking-tight text-slate-50 sm:text-2xl">
              {publicReport.report.isAlreadyOptimized
                ? "LLM Stack Efficiency Audit"
                : `Estimated ${formatUsd(publicReport.report.monthlySavings)}/mo (${formatUsd(publicReport.report.annualSavings)}/yr) LLM Cost Savings`}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              All personal details, emails, and company names are stripped
              before rendering.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <CopyShareButton sharePath={`/report/${publicReport.id}`} />
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white shadow-md shadow-[#2563EB]/25 transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
            >
              <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Run Your Own Workload</span>
            </Link>
          </div>
        </div>

        {/* Full Deterministic Results Breakdown (reused from Slice 4, PII-free) */}
        <ResultsSection report={publicReport.report} isPublicView />

        {/* Visitor CTA to run their own stack */}
        <section
          aria-labelledby="visitor-cta-heading"
          className="mt-10 rounded-2xl border border-[#2563EB]/40 bg-gradient-to-br from-[#11131A] via-[#11131A] to-[#2563EB]/15 p-6 sm:p-8"
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl">
              <h2
                id="visitor-cta-heading"
                className="text-xl font-extrabold tracking-tight text-slate-50"
              >
                Curious how much your own LLM stack can save?
              </h2>
              <p className="mt-1.5 text-sm text-slate-300">
                Compare 19 models across OpenAI, Anthropic, Google, Mistral,
                DeepSeek, and open-weight hosts with deterministic
                anti-double-counting math. Free, instant, zero login.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-[#2563EB]/25 transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
            >
              <span>Calculate Your LLM Savings</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 bg-[#09090B]">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-2 px-4 py-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:px-6">
          <p>
            <strong className="font-semibold text-slate-200">TokenTrim</strong>{" "}
            — LLM Cost Optimizer by Meterline.
          </p>
          <p>Report ID: {publicReport.id} · Deterministic pricing</p>
        </div>
      </footer>
    </div>
  );
}
