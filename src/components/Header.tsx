import Image from "next/image";
import Link from "next/link";
import { MODEL_CATALOG, PROVIDERS } from "@/lib/models";

export function Header() {
  const providerCount = Object.keys(PROVIDERS).length;
  const modelCount = MODEL_CATALOG.length;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#09090B]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <Link
          href="/"
          className="group flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B]"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-700/80 bg-white p-1 shadow-sm shadow-blue-600/20 transition-transform group-hover:scale-[1.03]">
            <Image
              src="/logo.png"
              alt="TokenTrim logo"
              width={40}
              height={40}
              priority
              className="h-9 w-9 object-contain"
            />
          </span>
          <span className="flex flex-col">
            <span className="text-lg font-bold leading-tight tracking-tight text-slate-50">
              Token<span className="text-[#10B981]">Trim</span>
            </span>
            <span className="text-xs font-medium text-slate-400">
              LLM Cost Optimizer by Meterline
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="hidden rounded-full border border-slate-800 bg-[#11131A] px-3 py-1 text-xs font-medium text-slate-300 sm:inline-flex">
            {providerCount} Providers · {modelCount} Models
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 text-xs font-medium text-[#34D399]">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
              aria-hidden="true"
            />
            Free · No Login
          </span>
        </div>
      </div>
    </header>
  );
}
