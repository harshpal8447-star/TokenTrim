import Link from "next/link";
import { ArrowLeft, Calculator } from "lucide-react";
import { Header } from "@/components/Header";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[#09090B] text-slate-50">
      <Header />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-6 py-20 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-[#11131A] px-3 py-1 font-mono text-xs font-semibold text-slate-300">
          404 · Not Found
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-50 sm:text-4xl">
          This TokenTrim report doesn&apos;t exist
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300">
          The link may have expired or been mistyped. You can calculate a fresh
          deterministic LLM cost optimization report in under a minute.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-[#2563EB]/25 transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <Calculator className="h-4 w-4" aria-hidden="true" />
          <span>Run TokenTrim Calculator</span>
        </Link>
      </main>
    </div>
  );
}
