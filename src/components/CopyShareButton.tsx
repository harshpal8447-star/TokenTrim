"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

interface CopyShareButtonProps {
  sharePath: string;
}

export function CopyShareButton({ sharePath }: CopyShareButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}${sharePath}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard API unavailable in non-secure contexts
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#11131A] px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-[#00F0FF]/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
          <span>Link Copied</span>
        </>
      ) : (
        <>
          <Share2 className="h-3.5 w-3.5 text-[#00F0FF]" aria-hidden="true" />
          <span>Copy Share Link</span>
        </>
      )}
    </button>
  );
}
