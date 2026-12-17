# Automated Test Suite (`TESTS.md`)

TokenTrim uses **Vitest** (`vitest@3.2.7`) for fast, deterministic unit and route-handler integration tests. No live external APIs (LLM, Supabase, or Resend) are contacted during test execution.

## How to Run Tests

```bash
npm test          # Run entire Vitest suite once (used by GitHub Actions CI)
npm run test:watch # Run Vitest in interactive watch mode during development
```

Full quality gate run by CI (`.github/workflows/ci.yml`):

```bash
npm run lint && npx tsc --noEmit && npm test
```

---

## Summary Against Requirements

| Requirement | Minimum Required | Implemented | Status |
| --- | --- | --- | --- |
| Deterministic cost engine tests (including anti-double-counting) | ≥ 5 | **8** | Passed |
| LLM intake output validation & abuse protection tests | ≥ 2 | **12** | Passed |
| Public share-link PII sanitization & lead tests | ≥ 1 | **6** | Passed |
| Workload presets & `localStorage` persistence tests | — | **2** | Passed |
| **Total Automated Tests** | **≥ 8** | **28** | **All Passing** |

---

## Complete Test Inventory (28 Tests across 6 Files)

### 1. [`tests/cost-engine.test.ts`](./tests/cost-engine.test.ts) — 8 Tests
1. **`supports all 6 providers with flagship, mid-tier, and smallest models (including DeepSeek)`**
   Verifies all 6 providers are registered in `MODEL_CATALOG` (19 models total) and every provider—including DeepSeek—exposes flagship, mid-tier, and smallest models.
2. **`calculates baseline monthly spend accurately for single and multi-line workloads`**
   Validates exact formula `Requests * (Input * PriceIn + Output * PriceOut) / 1,000,000` on single-line and multi-line workloads (`$1,800.00 + $320.00 = $2,120.00`).
3. **`enforces strict anti-double-counting so caching, batching, and routing apply sequentially only on the active surviving model`**
   Proves that after downgrading from `GPT-6-Astra` (`$10/$50`) to `Gemini 3.5 Flash-Lite` (`$0.10/$0.40`), prompt caching is computed strictly on the surviving model (never the replaced `$10` model), batch pricing applies strictly to `costAfterCaching`, 30% routing split applies strictly to `costAfterBatch`, the sum of all 5 levers equals exact `monthlySavings`, and savings never exceed baseline spend.
4. **`triggers the Meterline Call CTA when monthly savings exceed $1,000/month and applies committed capacity above threshold`**
   Confirms `ctaMode === "book_call"`, 20% Meterline committed-capacity calculation on post-optimization spend `>= $250/mo`, annual savings projection (`monthly * 12`), Top-3 model list, and non-empty 1-sentence reasons.
5. **`triggers the price-drop alert state with zero fabricated savings on already-efficient or <$50/mo workloads`**
   Verifies three cases: (a) already-optimal `Llama 3.1 8B` workload produces `$0` savings and `price_drop_alert`, (b) small `$14/mo` workload with `< $50/mo` savings triggers `price_drop_alert`, and (c) budget model with `must_stay_frontier` never fabricates an expensive model "downgrade".
6. **`handles edge cases: clamps prefixShare/batchShare to [0, 1], supports zero requests, and rejects negative tokens`**
   Tests clamping out-of-range shares (`1.75 → 1`, `-0.4 → 0`), zero-request `$0` / `0%` handling without `NaN`, and `RangeError` thrown on negative requests, input tokens, or output tokens.
7. **`falls back to $0 when the active model does not support prompt caching or batch pricing`**
   Verifies `DeepSeek-R1-Distill-Llama-8B` (no caching, no batch) returns `$0` for both levers and `Llama 3.1 405B` (no caching, supports batch) returns `$0` caching while preserving 50% batch savings.
8. **`triggers the save_report CTA for moderate savings ($50-$1,000/mo) and provides sorted Top-3 alternatives with trade-offs per line`**
   Validates `ctaMode === "save_report"` in the `$50–$1,000/mo` band and ensures each line's Top-3 table is sorted ascending by monthly price with `isRecommended`, quality labels, and trade-offs populated.

### 2. [`tests/llm-intake-validation.test.ts`](./tests/llm-intake-validation.test.ts) — 3 Tests
9. **`accepts valid structured JSON output and preserves inferred-field flags`**
   Verifies valid multi-line LLM JSON (both raw and fenced ```` ```json ````) passes `parseLlmIntakeOutput`, preserves and deduplicates `inferredFields`, and retains `batchShare` and assumptions.
10. **`rejects malformed JSON, missing fields, invalid enums, and provider/model mismatches with manual-form fallback`**
    Confirms broken JSON, empty strings, missing required token fields, invalid `taskType` enums, and mismatched `(provider, modelId)` pairs fail cleanly without throwing and return `{ ok: false, fallbackToManual: true }`.
11. **`enforces the 1,000-character max length cap on Plain-English intake requests`**
    Verifies `PlainEnglishRequestSchema` rejects 1,001-character and 4-character inputs while accepting valid `<= 1,000`-character strings.

### 3. [`tests/parse-workload-route.test.ts`](./tests/parse-workload-route.test.ts) — 9 Tests
12. **`enforces per-IP sliding window rate limits and resets after the window expires`**
13. **`enforces the hard <= $5.00/day spend cap even when configured higher and resets on UTC midnight`**
14. **`rejects descriptions exceeding 1,000 characters with 400 and manual-fallback flag`**
15. **`returns 503 graceful manual fallback when no server-side LLM API key is configured`**
16. **`extracts and validates workloads with inferredFields preserved when LLM succeeds`**
17. **`falls back cleanly with 422 when LLM returns malformed JSON or invalid schema`**
18. **`enforces per-IP rate limiting (10 requests/hour) and returns 429 with Retry-After`**
19. **`blocks LLM calls and returns 429 DAILY_CAP_REACHED once the $5/day cap is exhausted`**
20. **`returns 504 with manual fallback when the upstream LLM request times out`**

### 4. [`tests/sanitize-report.test.ts`](./tests/sanitize-report.test.ts) — 1 Test
21. **`strips email, companyName, role, spend band, and IP while preserving workloads and savings`**
    Confirms `sanitizeReportForPublic()` removes `email`, `companyName`, `role`, `monthlySpendBand`, `requesterIp`, and internal AI notes while preserving workloads, models, and savings figures verbatim.

### 5. [`tests/reports-and-leads.test.ts`](./tests/reports-and-leads.test.ts) — 5 Tests
22. **`rejects malformed emails, oversized fields, and invalid spend bands while accepting email-only leads`**
23. **`saves report and lead into separate Supabase tables, sends Resend email, and strips all PII from public report reads`**
    Verifies `POST /rest/v1/reports` has zero PII, `POST /rest/v1/leads` stores private lead details, Resend sends the `/report/[id]` link, and `getPublicReportById()` queries strictly `select=id,workloads,results,created_at` (never `select=*`).
24. **`succeeds and returns a shareable URL even when Resend is unconfigured`**
25. **`rejects invalid emails with 400 and enforces per-IP rate limiting on /api/reports`**
26. **`returns null for malformed report IDs without querying Supabase`**

### 6. [`tests/storage.test.ts`](./tests/storage.test.ts) — 2 Tests
27. **`validates default and example workload presets and round-trips through versioned serialization`**
28. **`safely rejects corrupted, version-mismatched, or invalid localStorage payloads`**
