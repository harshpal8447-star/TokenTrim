# Build Log (`BUILD_LOG.md`)

> **Developer note:** Update each `[YYYY-MM-DD]` date and `[X]` hours worked below to match your real calendar dates, hours spent, and commit timestamps across at least 5 distinct calendar days before final submission. For any day off, set `**Hours worked:** 0` and add a 1-line reason.

## Day 1
[YYYY-MM-DD — Day 1, align with Slice 1 git commit]
**Hours worked:** [X]
**Shipped today:**
- Bootstrapped Next.js 15 App Router + TypeScript (strict) + Tailwind CSS v4 + ESLint 9 + Vitest 3 project scaffold and initialized git on `main`.
- Optimized brand logo asset into `public/logo.png` (512×512 PNG, 99 KB, down from 5.8 MB).
- Defined core domain types (`src/types/workload.ts`), 19-model catalog across all 6 providers with flagship/mid-tier/smallest tiers (`src/lib/models.ts`), Zod schemas (`src/lib/schemas.ts`), deterministic sequential cost engine (`src/lib/cost-engine.ts`), and PII allow-list sanitizer (`src/lib/sanitize-report.ts`).
- Wrote and passed initial 11 Vitest tests covering catalog completeness, baseline math, anti-double-counting invariants, CTA thresholds, edge cases, LLM Zod parsing, and PII sanitization.
**Learned:**
- DeepSeek's live Dec 2026 API lists two V4 endpoints (`DeepSeek-V4-Pro` and `DeepSeek-V4.1-Flash`); adding `DeepSeek-R1-Distill-Llama-8B` as its smallest tier both satisfies the 3-tier-per-provider rule and provides a genuine non-caching, non-batch model to exercise `$0` fallback math.
- Putting a `$250/mo` post-optimization floor on Meterline's 20% committed-capacity discount prevents small already-efficient stacks from receiving fabricated enterprise savings.
**Stuck on:**
- Offline sandbox blocked `next/font/google` font downloads on the very first production build until fonts were cached during a networked build pass.
**Tomorrow:**
- Build Slice 2: responsive multi-line workload input form, dark SaaS branding header, example presets, and hydration-safe `localStorage` persistence.

## Day 2
[YYYY-MM-DD — Day 2, align with Slice 2 git commit]
**Hours worked:** [X]
**Shipped today:**
- Built `Header.tsx` with `next/image` priority logo, Meterline subtitle, and zero-login trust badge.
- Implemented `WorkloadLineCard.tsx` and `WorkloadForm.tsx` supporting up to 10 lines, provider-filtered model dropdowns with capability badges, accessible radio cards for quality requirements, synchronized 0–100% range + numeric inputs for caching/batch shares, "Load Example Workload", and "Clear / Reset".
- Added versioned `localStorage` persistence (`tokentrim:workloads:v1` in `src/lib/storage.ts`) hydrated safely in `useEffect` plus 2 new Vitest tests (13 total passing).
**Learned:**
- Initializing client state deterministically from `DEFAULT_WORKLOAD_LINES` and reading `localStorage` strictly inside `useEffect` (with a `skipNextSaveRef` guard) eliminates React hydration mismatches while preserving instant reloads.
**Stuck on:**
- Ensuring numeric `<input type="number">` fields did not produce `NaN` or trap users when clearing digits; resolved with safe blank-to-zero parsing and clamping.
**Tomorrow:**
- Build Slice 3: server-side Plain-English LLM Intake (`/api/parse-workload`), per-IP rate limiting, hard `<= $5/day` spend cap, and graceful manual-form fallback UI.

## Day 3
[YYYY-MM-DD — Day 3, align with Slice 3 git commit]
**Hours worked:** [X]
**Shipped today:**
- Built `src/lib/abuse-protection.ts` (`SlidingWindowRateLimiter` at 10 req/hr per IP + `DailySpendTracker` hard-clamped to `<= $5.00/day` UTC).
- Authored strict catalog-grounded system prompt (`src/lib/intake-prompt.ts`), server-only Gemini/OpenAI fetch client with 12s `AbortController` timeout (`src/lib/llm-intake.ts`), and `POST /api/parse-workload`.
- Built `PlainEnglishIntake.tsx` and `WorkloadWorkspace.tsx` populating editable cards with cyber-teal `Inferred` badges and assumptions callouts (never skipping human review) plus a friendly manual-fallback banner on any error/cap/timeout.
- Added 9 Vitest route and abuse-protection tests (22 total passing).
**Learned:**
- Supporting both `GEMINI_API_KEY` and `OPENAI_API_KEY` via thin native `fetch` adapters avoids SDK bloat while allowing instant deployment with whichever provider key is available.
**Stuck on:**
- Ordering validation vs. rate limiting in `/api/parse-workload` so tiny accidental typos (`< 10 chars`) return a helpful `400` without burning a user's hourly AI quota, while still rejecting giant bodies (`> 8 KB`) before parsing.
**Tomorrow:**
- Build Slice 4: full Results section, zero-dependency SVG lever contribution chart, per-line Top-3 comparison tables, and honest conditional CTAs.

## Day 4
[YYYY-MM-DD — Day 4, align with Slice 4 git commit]
**Hours worked:** [X]
**Shipped today:**
- Built `ResultsSection.tsx` with 4 KPI hero cards, sequential anti-double-counting order strip, and explicit assumed flat 20% committed-capacity disclosure.
- Built zero-dependency accessible SVG + `role="meter"` `LeverChart.tsx`, `LineResultCard.tsx` (Current → Recommended → Savings + 1-sentence reason + Top-3 eligible model comparison table), and `ConditionalCta.tsx` (`> $1,000/mo` Meterline Call, `< $50/mo` honest price-drop alert, `$50–$1,000/mo` Save & Share).
- Added Vitest coverage for moderate CTA threshold and Top-3 sorting (23 total passing); First Load JS stayed at 146 kB.
**Learned:**
- A pure semantic SVG stacked bar plus `role="meter"` rows adds only ~7 kB to the route bundle compared to 100+ kB for a full charting library, protecting Mobile Lighthouse Performance.
**Stuck on:**
- Designing the Top-3 comparison table so it stays scannable on 375px mobile viewports without clipping columns; solved with a bordered `overflow-x-auto` container and `min-w-[540px]` table layout.
**Tomorrow:**
- Build Slice 5: Supabase schema (`reports` + `leads`), `POST /api/reports`, Resend email delivery, post-results lead modal, `/report/[id]` PII-free public page, and dynamic OG/Twitter images.

## Day 5
[YYYY-MM-DD — Day 5, align with Slice 5 git commit]
**Hours worked:** [X]
**Shipped today:**
- Created `supabase/schema.sql` physically isolating `public.reports` (zero PII) from `public.leads` (private PII, RLS enabled) and built server-side `src/lib/supabase.ts` with explicit column queries (`select=id,workloads,results,created_at`) and `src/lib/email.ts` (Resend with graceful degradation).
- Implemented `POST /api/reports` with per-IP rate limiting (15/hr), Zod validation, and server-side re-computation of deterministic savings so client numbers cannot be spoofed.
- Built `SaveReportModal.tsx` wired to all three Slice 4 CTAs, `/report/[id]/page.tsx` with dynamic `generateMetadata`, and Flexbox-only `ImageResponse` cards (`opengraph-image.tsx`, `twitter-image.tsx`, `/api/og/[id]/route.tsx`).
- Added 5 Vitest tests for lead validation, separate table inserts, Resend delivery, and zero-PII public reads (28 total passing).
**Learned:**
- Satori (`next/og`) strictly requires `display: "flex"` on every multi-child container and throws if CSS Grid is used, so extracting a shared Flexbox-only `src/lib/og-card.tsx` keeps OG, Twitter, and `/api/og/[id]` routes consistent and crash-free.
**Stuck on:**
- TypeScript control-flow narrowing narrowed a `let` variable assigned inside an async `vi.spyOn(fetch)` mock callback to `never`; fixed cleanly by wrapping mock captures in a typed object container.
**Tomorrow:**
- Complete Slice 6: GitHub Actions CI, Mobile Lighthouse/a11y polish, all root Markdown engineering & GTM docs, live Vercel deploy, and real customer interviews.

## Day 6
[YYYY-MM-DD — Day 6, align with Slice 6 git commit, Vercel deploy & Lighthouse check]
**Hours worked:** [X]
**Shipped today:**
- Added `.github/workflows/ci.yml` running `npm ci`, `npm run lint`, `npx tsc --noEmit`, and `npm test` on Node 20 for every push and PR to `main`.
- Completed Mobile Lighthouse & accessibility polish: added branded `src/app/not-found.tsx`, configured `icons: { icon: "/logo.png" }` and `viewport.themeColor` in `layout.tsx` to eliminate `/favicon.ico` 404s, and bumped muted placeholder/zero-value contrast to `text-slate-400` (`>= 4.5:1` WCAG AA).
- Authored all required root Markdown files (`README.md`, `ARCHITECTURE.md`, `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `PROMPTS.md`, `TESTS.md`, `BUILD_LOG.md`, `RETRO.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `CUSTOMER_CONVERSATIONS.md` template, `LANDING_COPY.md`, `METRICS.md`).
- `[TODO: Add live Vercel deployment URL, real Mobile Lighthouse scores, screenshots, demo video, and notes from 3 real customer interviews]`
**Learned:**
- Missing a favicon metadata entry causes a silent `/favicon.ico` 404 network error that immediately penalizes Lighthouse Best Practices even when the app code itself has zero console errors.
**Stuck on:**
- `[TODO: Note any deployment / Supabase / Resend / DNS hiccup encountered during live Vercel rollout, or "None — all checks green"]`
**Tomorrow:**
- `[TODO: Fill in real post-launch next steps after completing the 3 customer interviews and sharing TokenTrim in developer communities]`
