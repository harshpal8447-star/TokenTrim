"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  CheckCircle2,
  Loader2,
  Wand2,
} from "lucide-react";
import { MAX_PLAIN_ENGLISH_CHARS } from "@/lib/schemas";
import type { WorkloadLineInput } from "@/types/workload";

const SAMPLE_DESCRIPTION =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

export interface ExtractedWorkloadPayload {
  workloads: WorkloadLineInput[];
  summary?: string;
}

interface PlainEnglishIntakeProps {
  onExtracted: (payload: ExtractedWorkloadPayload) => void;
}

interface ParseApiResponse {
  ok: boolean;
  workloads?: WorkloadLineInput[];
  summary?: string;
  remainingRequests?: number;
  fallbackToManual?: boolean;
  errorCode?: string;
  message?: string;
}

export function PlainEnglishIntake({ onExtracted }: PlainEnglishIntakeProps) {
  const [text, setText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [fallbackMessage, setFallbackMessage] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  const charCount = text.length;
  const trimmedLength = text.trim().length;
  const isOverLimit = charCount > MAX_PLAIN_ENGLISH_CHARS;
  const canSubmit = !isLoading && trimmedLength >= 10 && !isOverLimit;

  async function handleExtract(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;

    setIsLoading(true);
    setFallbackMessage(null);
    setSuccessNote(null);

    try {
      const response = await fetch("/api/parse-workload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() }),
      });

      const data = (await response.json().catch(() => null)) as
        | ParseApiResponse
        | null;

      if (!response.ok || !data?.ok || !data.workloads) {
        setFallbackMessage(
          data?.message ??
            "Could not extract workloads automatically. Please enter or adjust your lines below.",
        );
        return;
      }

      onExtracted({
        workloads: data.workloads,
        summary: data.summary,
      });

      const lineCount = data.workloads.length;
      const lineWord = lineCount === 1 ? "workload line" : "workload lines";
      setSuccessNote(
        `Extracted ${lineCount} ${lineWord}. Review every field marked "Inferred" below, edit if needed, then click Calculate Savings.`,
      );
    } catch {
      setFallbackMessage(
        "Network error reaching the AI parser. Please fill or edit your workload manually below.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section
      aria-labelledby="plain-english-heading"
      className="mb-8 rounded-2xl border border-[#00F0FF]/25 bg-gradient-to-br from-[#11131A] via-[#11131A] to-[#00F0FF]/[0.05] p-4 shadow-lg shadow-black/25 sm:p-6"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#00F0FF]/35 bg-[#00F0FF]/10 text-[#00F0FF]">
            <Wand2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="plain-english-heading"
              className="text-sm font-bold tracking-tight text-slate-100 sm:text-base"
            >
              Describe your LLM stack in plain English
            </h2>
            <p className="text-xs text-slate-400">
              Optional shortcut — AI only fills the form below; all cost math is
              100% deterministic.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setText(SAMPLE_DESCRIPTION);
            setFallbackMessage(null);
          }}
          className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-700/80 bg-[#0B0D12] px-3 py-1 text-xs font-medium text-slate-300 transition-colors hover:border-[#00F0FF]/50 hover:text-[#00F0FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
        >
          Insert sample prompt
        </button>
      </div>

      <form onSubmit={handleExtract} noValidate className="space-y-3">
        <div>
          <label htmlFor="plain-english-input" className="sr-only">
            Describe your LLM workloads in plain English (max{" "}
            {MAX_PLAIN_ENGLISH_CHARS} characters)
          </label>
          <textarea
            id="plain-english-input"
            rows={3}
            maxLength={MAX_PLAIN_ENGLISH_CHARS}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (fallbackMessage) setFallbackMessage(null);
            }}
            placeholder={SAMPLE_DESCRIPTION}
            aria-describedby="plain-english-meta"
            className="w-full resize-y rounded-xl border border-slate-700/80 bg-[#0B0D12] px-3.5 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-400 transition-colors hover:border-slate-600 focus:border-[#00F0FF] focus:outline-none focus:ring-2 focus:ring-[#00F0FF]/30"
          />

          <div
            id="plain-english-meta"
            className="mt-2 flex flex-wrap items-center justify-between gap-3"
          >
            <span
              aria-live="polite"
              className={`font-mono text-xs ${
                isOverLimit
                  ? "font-semibold text-rose-400"
                  : charCount >= 850
                    ? "text-amber-300"
                    : "text-slate-400"
              }`}
            >
              {charCount} / {MAX_PLAIN_ENGLISH_CHARS} characters
              {trimmedLength > 0 && trimmedLength < 10
                ? " (enter at least 10 characters)"
                : ""}
            </span>

            <button
              type="submit"
              disabled={!canSubmit}
              aria-busy={isLoading}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#00F0FF]/45 bg-[#00F0FF]/15 px-4 py-2 text-xs font-semibold text-[#67F7FF] transition-all hover:bg-[#00F0FF]/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              {isLoading ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Extracting workload...</span>
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4" aria-hidden="true" />
                  <span>Extract Workload with AI</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Graceful Manual Fallback Banner */}
        {fallbackMessage ? (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-xl border border-amber-500/40 bg-amber-950/35 p-3.5 text-xs text-amber-100 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-400"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold text-amber-50">
                  AI intake unavailable — please fill or edit your workload
                  manually below
                </p>
                <p className="mt-0.5 text-amber-200/90">{fallbackMessage}</p>
              </div>
            </div>
            <a
              href="#manual-workload-form"
              className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-100 transition-colors hover:bg-amber-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] sm:self-center"
            >
              <span>Manual form</span>
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        ) : null}

        {/* Review-Before-Calculate Confirmation Banner */}
        {successNote ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 p-3.5 text-xs text-emerald-100"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]"
              aria-hidden="true"
            />
            <p>{successNote}</p>
          </div>
        ) : null}
      </form>
    </section>
  );
}
