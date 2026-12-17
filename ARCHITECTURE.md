# TokenTrim Architecture

## System Diagram

```mermaid
flowchart TD
    User["User Browser (Mobile / Desktop)"]

    subgraph Client["Next.js App Router Client"]
        IntakeUI["PlainEnglishIntake.tsx (max 1,000 chars)"]
        FormUI["WorkloadForm.tsx + localStorage v1"]
        ResultsUI["ResultsSection.tsx + SVG LeverChart + Top-3 Table"]
        ModalUI["SaveReportModal.tsx (post-results email capture)"]
    end

    subgraph Server["Vercel Fluid Compute (Next.js Node.js Runtime)"]
        ParseAPI["POST /api/parse-workload"]
        Guard["abuse-protection.ts (IP Rate Limit + <= $5/day Spend Cap)"]
        ZodParse["schemas.ts (Zod Strict Validation)"]
        CostEngine["cost-engine.ts (100% Deterministic Sequential Math)"]
        ReportsAPI["POST /api/reports"]
        PublicPage["GET /report/[id] (Server Component)"]
        OGGen["GET /report/[id]/opengraph-image & /api/og/[id] (Satori PNG)"]
        Sanitizer["sanitize-report.ts (Strict Allow-List)"]
    end

    subgraph External["Managed Services"]
        LLM["Gemini 2.5 Flash / GPT-4o-mini (12s timeout)"]
        ReportsDB["Supabase: public.reports (ZERO PII)"]
        LeadsDB["Supabase: public.leads (Private PII, RLS locked)"]
        Resend["Resend Transactional Email API"]
    end

    User --> IntakeUI
    User --> FormUI
    IntakeUI -->|"POST plain text"| ParseAPI
    ParseAPI --> Guard
    Guard -->|"Allowed"| LLM
    Guard -->|"429 Rate Limit / Daily Cap"| IntakeUI
    LLM --> ZodParse
    ZodParse -->|"Validated lines + inferredFields"| FormUI
    ZodParse -->|"422 / 504 Fallback banner"| IntakeUI

    FormUI -->|"Client-side deterministic run"| CostEngine
    CostEngine --> ResultsUI
    ResultsUI -->|"Conditional CTA click"| ModalUI

    ModalUI -->|"POST workloads + lead"| ReportsAPI
    ReportsAPI -->|"Rate limit + re-compute"| CostEngine
    ReportsAPI -->|"Insert id, workloads, results"| ReportsDB
    ReportsAPI -->|"Insert email, company, role, intent"| LeadsDB
    ReportsAPI -->|"Send summary + share URL"| Resend
    ReportsAPI -->|"201 shareUrl"| ModalUI

    User -->|"Visit shared link"| PublicPage
    PublicPage -->|"SELECT id, workloads, results, created_at"| ReportsDB
    ReportsDB --> Sanitizer
    Sanitizer --> PublicPage
    OGGen -->|"SELECT id, workloads, results, created_at"| ReportsDB
```

---

## End-to-End Data Flow

1. **Plain-English Intake (Optional AI):** The user enters up to 1,000 characters in `PlainEnglishIntake.tsx` and clicks **Extract Workload with AI**. `POST /api/parse-workload` validates payload size and schema, enforces per-IP rate limiting and the daily spend cap, calls Gemini Flash or OpenAI mini with a 12-second `AbortController` timeout, and validates the JSON response with `parseLlmIntakeOutput()` (`LlmIntakeResponseSchema`). Every estimated parameter is returned in `inferredFields` and loaded into `WorkloadForm.tsx` for human review — calculation is never auto-triggered without review.
2. **Manual Configuration & Persistence:** Users edit, duplicate, add, or remove up to 10 workload lines. State is automatically persisted to `localStorage` under a versioned envelope (`tokentrim:workloads:v1`) hydrated safely after mount to avoid SSR mismatches.
3. **Deterministic Cost Engine (`src/lib/cost-engine.ts`):** Clicking **Calculate Savings** validates inputs with `WorkloadListSchema` and executes pure arithmetic sequentially per line:
   - **Baseline:** `Requests * (AvgInput * PriceIn + AvgOutput * PriceOut) / 1,000,000`
   - **Model Downgrade:** Cheapest eligible catalog model meeting `(taskType, qualityRequirement)` — never upgrades cost.
   - **Prompt Caching:** 85% cache hit rate on `repeatedPrefixShare` of input tokens applied **strictly on the active surviving model**.
   - **Batch Pricing:** Model's batch discount (~50%) applied **strictly on post-caching cost**.
   - **Routing Split:** 30% of easy `classification_extraction` traffic routed to the cheapest smallest model evaluated on post-batch cost.
   - **Committed Capacity:** Assumed flat 20% Meterline discount on post-optimization spend when portfolio spend `>= $250/mo`.
4. **Lead Capture, Storage & Email (`POST /api/reports`):** Only after reviewing results does the user optionally click a CTA (`Book a Call`, `Save & Share Report`, or `Notify me when prices drop`). The server validates email and field lengths via `LeadSubmissionSchema`, enforces per-IP rate limiting (15/hr), **re-computes deterministic savings server-side** so client totals cannot be spoofed, writes sanitized workloads + results to `public.reports`, writes PII (`email`, `company_name`, `role`, `monthly_spend_band`, `intent`) to `public.leads`, and fires a Resend email containing the headline savings and `/report/[id]` URL. Missing or failing Resend credentials degrade gracefully without failing report creation.
5. **Public Sharing & Dynamic Social Cards:** `GET /report/[id]` queries **only** `public.reports` with explicit column projection (`select=id,workloads,results,created_at`), passes the row through `sanitizeReportForPublic()`, and renders the read-only `ResultsSection`. `opengraph-image.tsx`, `twitter-image.tsx`, and `/api/og/[id]` render a Flexbox-only 1200×630 PNG card via `next/og` `ImageResponse` displaying the savings hero figure with zero PII.

---

## Stack Rationale

- **Next.js 15 App Router + TypeScript:** Co-locates static marketing/calculator shell, server-only API Route Handlers, dynamic SSR public report pages, and `next/og` social image generation in one strongly typed codebase with automatic code splitting and zero client secret leakage.
- **Tailwind CSS v4 + Custom SVG Charts:** Delivers dark SaaS polish and responsive mobile layouts while keeping First Load JS around 150 kB (`/` ) and 123 kB (`/report/[id]`) — well inside Mobile Lighthouse Performance `>= 85` budgets.
- **Supabase (PostgreSQL):** Provides durable relational storage with JSONB flexibility for multi-line workload snapshots, strict foreign-key integrity between `leads` and `reports`, and native Row Level Security isolating PII.
- **Resend:** Lightweight HTTP transactional email API with zero SMTP maintenance and straightforward domain verification.
- **Vercel (Node.js Fluid Compute):** Zero-config deployments, instant preview URLs, automatic image optimization (`next/image`), and persistent Node.js instances that support full `next/og` rendering without deprecated Edge runtime constraints.

---

## Bounding LLM Cost, Latency & Abuse

All AI usage is isolated inside `POST /api/parse-workload` with four layered defenses:

| Guardrail | Limit | Implementation |
| --- | --- | --- |
| Input size cap | `<= 1,000` chars (`8 KB` raw body) | `PlainEnglishRequestSchema` (`400 INPUT_TOO_LONG` / `INVALID_INPUT`) |
| Per-IP rate limit | `10` requests / hour per IP | `SlidingWindowRateLimiter` keyed on `x-forwarded-for` / `x-real-ip` with bounded 10k-key eviction |
| Hard daily spend cap | `<= $5.00 / day` UTC | `DailySpendTracker` (hard-clamped `<= 5.0` in code even if env var is set higher); pre-flight check before `fetch`, token-usage accounting after |
| Upstream timeout | `12 seconds` | `AbortController` timer in `callIntakeLlm()`; returns `504 LLM_TIMEOUT` |

### Exact Behavior When the `$5/day` Cap or IP Rate Limit Is Hit

1. **When the `$5/day` daily spend cap is reached:**
   - `intakeSpendTracker.canAfford(0.005)` evaluates **before** `fetch()` is ever invoked — **zero upstream LLM requests are sent** and no additional API spend can accrue.
   - The server immediately returns HTTP **`429 Too Many Requests`** with `Cache-Control: no-store` and JSON payload:
     ```json
     {
       "ok": false,
       "fallbackToManual": true,
       "errorCode": "DAILY_CAP_REACHED",
       "message": "Daily AI intake limit ($5.00/day) has been reached. Please fill or edit your workload manually below."
     }
     ```
   - `PlainEnglishIntake.tsx` catches the non-2xx response and renders a high-contrast amber `role="alert"` fallback banner (*"AI intake unavailable — please fill or edit your workload manually below"*) with a one-click jump link to `#manual-workload-form`. The deterministic calculator, `localStorage` persistence, results page, and report saving remain **100% functional**.
   - At **00:00 UTC**, `DailySpendTracker` automatically rolls over the UTC date key and resets daily spend to `$0.00`.
2. **When the per-IP rate limit (10/hr on `/api/parse-workload` or 15/hr on `/api/reports`) is hit:**
   - The server short-circuits before hitting the LLM or database and returns HTTP **`429`** with `Retry-After` (seconds until oldest request expires from the sliding window) and `X-RateLimit-Remaining: 0`.
   - On `/api/parse-workload`, the UI surfaces the same graceful manual-fallback banner so legitimate users on shared corporate NATs can still calculate savings manually without friction.

---

## Scaling Plan: 10,000 Reports / Day

At 10,000 reports/day (~7 reports/min average, ~50–100/min during a Product Hunt or X viral spike), the deterministic math and static home page scale effortlessly, while four operational bottlenecks must be upgraded:

1. **Distributed Rate Limiting & Spend Ledger (Upstash Redis):** Replace the per-instance in-memory `SlidingWindowRateLimiter` and `DailySpendTracker` with atomic Redis Lua scripts (`INCRBYFLOAT` on `tokentrim:llm_spend:YYYY-MM-DD` and sliding-window ZSET rate limits). This keeps the `$5/day` cap strict across dozens of concurrent serverless instances.
2. **CDN Caching for Public Reports & OG Images:** Since saved reports are immutable (`reports` rows are append-only), add `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800` (and Next.js ISR / `revalidate = 86400`) on `/report/[id]` and `/api/og/[id]`. A viral X post receiving 500k impressions then hits the CDN cache instead of regenerating Satori PNGs or querying Supabase.
3. **Asynchronous Email Queue (Vercel Queues / Background Worker):** Decouple Resend calls from the `POST /api/reports` response path by enqueueing `{ reportId, email, intent }` into a durable queue with exponential retry and dead-letter alerting. This cuts `POST /api/reports` p95 latency from ~600 ms to ~120 ms and prevents Resend rate spikes from dropping emails.
4. **PostgreSQL Storage & Indexing Hygiene:** At 10k reports/day (~3.65M rows/year, ~15 KB JSONB each ≈ 55 GB/year), partition `public.reports` and `public.leads` monthly by `created_at`, add a partial index on `leads(intent, created_at)` for Meterline's sales CRM sync, enforce a `UNIQUE` dedupe guard on `(email, report_id)`, and archive reports untouched for > 18 months to cold object storage (S3/R2).
