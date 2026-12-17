# TokenTrim — LLM Cost Optimizer by Meterline

TokenTrim is a free, zero-login LLM cost optimizer built for engineering leads, AI platform teams, and founders running production workloads across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and open-weight hosts. Users either describe their stack in plain English or configure multi-line workloads directly, then see exact, sequential, anti-double-counting savings across model downgrade, prompt caching, batch pricing, routing splits, and Meterline committed capacity. Reports can be saved, emailed via Resend, and shared as PII-free public links with dynamic social preview cards.

- **Live Deployed URL:** `[TODO: Insert live Vercel production URL, e.g., https://tokentrim.vercel.app]`
- **Demo Video (2–3 min walkthrough):** `[TODO: Insert Loom / YouTube demo video URL]`

---

## Screenshots

> Replace the placeholders below with real screenshots captured from the live Vercel deployment before final submission.

1. **Plain-English Intake & Multi-Line Workload Form:**
   `![TokenTrim Workload Intake Form](./docs/screenshots/01-workload-form.png)` *(TODO: add screenshot)*
2. **Deterministic Savings Results & SVG Lever Breakdown Chart:**
   `![TokenTrim Results and Lever Chart](./docs/screenshots/02-results-and-chart.png)` *(TODO: add screenshot)*
3. **Per-Line Breakdown, Top-3 Model Comparison & Conditional Meterline CTA:**
   `![TokenTrim Per-Line Comparison and CTA](./docs/screenshots/03-line-breakdown-cta.png)` *(TODO: add screenshot)*
4. **Public PII-Free `/report/[id]` Share Page & Dynamic Open Graph Card:**
   `![TokenTrim Public Report and OG Card](./docs/screenshots/04-public-report-og.png)` *(TODO: add screenshot)*

---

## Quick Start

### 1. Clone and Install

```bash
git clone https://github.com/harshpal8447-star/TokenTrim.git
cd TokenTrim
npm ci
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in the keys you want active:

```bash
cp .env.example .env.local
```

| Variable | Required? | Scope | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Recommended | Public | Base URL for `metadataBase`, shareable `/report/[id]` links, OG cards, and emails (defaults to `http://localhost:3000`). |
| `GEMINI_API_KEY` | Optional* | Server only | Google Gemini API key for Plain-English Intake (defaults to `gemini-2.5-flash`). |
| `OPENAI_API_KEY` | Optional* | Server only | OpenAI API key fallback for Plain-English Intake (defaults to `gpt-4o-mini`). |
| `INTAKE_LLM_MODEL` | Optional | Server only | Override the intake parser model ID. |
| `INTAKE_DAILY_SPEND_CAP_USD` | Optional | Server only | Daily intake budget cap in USD (hard-clamped to `<= 5.00` in code). |
| `INTAKE_LLM_DISABLED` | Optional | Server only | Set `"true"` as an instant kill-switch for AI intake (manual form remains 100% functional). |
| `SUPABASE_URL` | Required in prod | Server only | Supabase project URL for `reports` and `leads` tables. |
| `SUPABASE_SERVICE_ROLE_KEY` | Required in prod | Server only | Server-side Supabase service role key (never exposed to browser). |
| `RESEND_API_KEY` | Optional | Server only | Resend API key for transactional report emails (report creation still succeeds if omitted). |
| `RESEND_FROM_EMAIL` | Optional | Server only | Verified sender address for Resend emails. |

\*If neither `GEMINI_API_KEY` nor `OPENAI_API_KEY` is set, `/api/parse-workload` cleanly returns `503` and the UI falls back to the manual workload form with an explanatory banner.

### 3. Apply the Supabase Schema

Run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor to create the isolated `public.reports` and `public.leads` tables with Row Level Security enabled.

### 4. Run Locally & Run Tests

```bash
npm run dev      # Start Next.js dev server at http://localhost:3000
npm run lint     # ESLint checks
npx tsc --noEmit # Strict TypeScript type-checking
npm test         # Vitest unit & route handler test suite (28 tests)
npm run build    # Production build verification
```

### 5. Deploy to Vercel

1. Push the repository to GitHub (`main` branch).
2. Import the repository in Vercel (Framework Preset: **Next.js**, Node.js 20+).
3. Add `NEXT_PUBLIC_APP_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and either `GEMINI_API_KEY` or `OPENAI_API_KEY` in **Project Settings → Environment Variables**.
4. Deploy — GitHub Actions CI (`.github/workflows/ci.yml`) runs lint, type-check, and tests automatically on every push to `main`.

---

## Decisions

1. **Strict Separation of AI Intake vs. Deterministic Cost Engine:** We restrict LLM calls exclusively to translating free-text workload descriptions into structured JSON (`POST /api/parse-workload`) and run every dollar, percentage, caching, batching, routing, and committed-capacity calculation in pure TypeScript (`src/lib/cost-engine.ts`). Letting an LLM compute spend invites silent hallucinated arithmetic and erodes trust with technical buyers.
2. **Physical Table Split (`reports` vs. `leads`) + Explicit Column Projection:** Instead of storing `email` and `company_name` on the `reports` row and filtering them in React, we isolate all PII in a separate `public.leads` table with RLS enabled and query `public.reports` with an explicit column list (`select=id,workloads,results,created_at`) plus allow-list Zod sanitization (`sanitizeReportForPublic`). Even a rendering bug on `/report/[id]` cannot leak a lead's email or company name.
3. **Server-Side Re-Computation on Report Save:** `POST /api/reports` ignores client-supplied dollar totals and re-runs `optimizeWorkloads(workloads)` on the server before writing to Supabase. This prevents tampered viral links claiming fabricated `$500k/mo` savings from ever being hosted under Meterline's brand.
4. **Zero-Dependency SVG Lever Chart Over Heavy Client Chart Libraries:** Rather than importing Recharts (~100+ kB gzipped client JS) for a five-bar breakdown, we built an accessible semantic SVG + `role="meter"` chart in `src/components/LeverChart.tsx`. Total First Load JS stays at ~150 kB on `/` and ~123 kB on `/report/[id]`, protecting Mobile Lighthouse Performance (`>= 85`) and Accessibility (`>= 90`).
5. **Honest `$250/mo` Committed-Capacity Floor & `< $50/mo` Anti-Pitch State:** We only apply Meterline's assumed flat 20% committed-capacity discount when post-optimization spend is `>= $250/mo` (`$3k/yr`), and when total savings fall below `$50/mo`, we tell users plainly that their stack is already efficient and offer a price-drop alert instead of pitching a sales call. Honesty converts skeptical senior engineers far better than inflated savings banners.

---

## Project Documentation

- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — System architecture, data flow, abuse caps, and 10k reports/day scaling plan
- [`PRICING_SOURCES.md`](./PRICING_SOURCES.md) — Verified per-1M token, caching, and batch pricing sources
- [`MODEL_TIERS.md`](./MODEL_TIERS.md) — Task-to-model quality tier mappings and benchmark citations
- [`PROMPTS.md`](./PROMPTS.md) — Plain-English intake prompt, Zod schema, and prompt failure history
- [`TESTS.md`](./TESTS.md) — Complete Vitest test inventory and how to run them
- [`BUILD_LOG.md`](./BUILD_LOG.md) — 6-day engineering build diary
- [`RETRO.md`](./RETRO.md) — Post-build engineering retrospective
- [`GTM.md`](./GTM.md), [`UNIT_ECONOMICS.md`](./UNIT_ECONOMICS.md), [`METRICS.md`](./METRICS.md), [`LANDING_COPY.md`](./LANDING_COPY.md), [`CUSTOMER_CONVERSATIONS.md`](./CUSTOMER_CONVERSATIONS.md) — Go-to-market, economics, metrics, copy, and customer interview template
