# Engineering Retrospective (`RETRO.md`)

## 1. Hardest Bug & Debugging Process

The trickiest defect appeared during Slice 1 and Slice 4 integration when validating edge cases on already-optimized workloads and multi-lever anti-double-counting. Early in prototyping, I suspected a simple floating-point rounding drift when checking whether the five optimization levers summed exactly to `baselineMonthlyCost - optimizedMonthlyCost`. When I ran an already-efficient workload on `Llama 3.1 8B` (`$50/mo`, zero caching, zero batching, `"cheapest that works"`), two subtle bugs surfaced together: first, applying Meterline's 20% committed-capacity discount unconditionally reported `$10/mo` in "savings" on a tiny hobby stack that would never qualify for a committed-capacity enterprise contract; second, when a workload on `GPT-6-Astra` had `classification_extraction` plus `repeatedPrefixShare = 0.8` and `batchShare = 0.6`, naive ordering calculated the 30% routing split against `costAfterDowngrade` instead of `costAfterBatch`, slightly overstating routing savings by double-counting the 50% batch discount on the routed slice.

To isolate both issues, I wrote hand-calculated golden fixtures in `tests/cost-engine.test.ts` computing every intermediate stage (`baseline → costAfterDowngrade → costAfterCaching → costAfterBatch → costAfterRouting → optimizedMonthlyCost`) independently. Inspecting the delta revealed that the routing target model (`Llama 3.1 8B`) also needed to be evaluated at its own post-caching, post-batch effective monthly cost (`effectiveCostOf(Ms)`) before subtracting from `costAfterBatch`. Fixing the formula to `ROUTING_SPLIT_SHARE * (costAfterBatch - effectiveCost(Ms))`, keeping 6-decimal internal precision so lever sums match to `< 1e-5`, and adding an explicit `$250/mo` portfolio floor for committed capacity made every invariant hold cleanly across all 8 cost-engine tests.

---

## 2. A Decision Reversed During the Week

Midway through the build, I reversed two tightly connected design decisions: first, I initially planned to install Recharts for the Slice 4 lever contribution chart; second, I initially modeled Meterline's 20% committed-capacity discount as an unconditional line-level multiplier applied to every single workload regardless of monthly spend.

What changed my mind on the chart library was inspecting the Next.js production bundle output after Slice 3 (`139 kB` First Load JS on `/`) alongside the strict Mobile Lighthouse Performance target (`>= 85`). Pulling in Recharts plus D3 sub-dependencies would have added roughly `90–120 kB` of gzipped client JavaScript just to render five horizontal bars, hurting mobile Total Blocking Time and First Contentful Paint for zero functional benefit. Replacing it with a bespoke, zero-dependency semantic SVG stacked proportion bar and accessible `role="meter"` rows kept First Load JS at `146 kB` (`+7 kB` total) while giving exact control over WCAG AA contrast and screen-reader `aria-valuetext`.

What changed my mind on unconditional committed capacity was testing the `"already well-optimized"` user journey. Showing a founder spending `$50/mo` on `Llama 3.1 8B` a fake `"Save $10/mo with Meterline committed capacity"` bar immediately broke the product's honesty promise. Moving committed capacity evaluation to the portfolio level with a transparent `$250/mo` (`$3k/yr`) floor—and disclosing the assumption right on the Results banner—turned a credibility liability into a trust signal.

---

## 3. How the Intake Prompt Evolved

The Plain-English intake prompt in `src/lib/intake-prompt.ts` went through three distinct iterations before passing strict Zod validation reliably. The concrete real-world input that broke the first version was the canonical multi-line prompt: *"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."*

Version 1 simply described the JSON keys and asked the model to pick a provider and model. On that input, the LLM failed in three ways at once: it returned legacy model names (`"gpt-4o"` and `"gpt-4o-mini"`) that did not exist in our December 2026 catalog; it emitted `repeatedPrefixShare: 65` and `batchShare: 100` as integer percentages instead of `[0, 1]` ratios; and it wrapped the JSON inside markdown triple backticks while leaving `inferredFields` empty even though token counts were never stated by the user.

I fixed all three failure classes structurally rather than with brittle post-hoc string patching. First, I dynamically generated `CATALOG_REFERENCE` directly from `MODEL_CATALOG` so every exact `provider` and `modelId` pair is injected verbatim into the system prompt, paired with an explicit legacy-alias mapping section (`"GPT-4"` → `openai:gpt-6-astra`, `"nightly job"` → `batchShare: 1.0`). Second, I embedded concrete `[0, 1]` ratio examples and a mandatory `inferredFields` checklist so every guessed field renders a cyber-teal `Inferred` badge in the UI. Third, I paired low-temperature JSON mode (`0.1`) with defensive fence-stripping and `.superRefine(validateProviderModelMatch)` in `parseLlmIntakeOutput()`, verified across 12 Vitest intake tests.

---

## 4. How AI Coding Tools Were Used

I used Antigravity (Google's coding agent) throughout the six slices for rapid TypeScript scaffolding, Tailwind responsive layouts, boilerplate Vitest test cases, and web-grounded December 2026 API pricing research. Delegating repetitive component markup, Next.js 15 App Router route plumbing, and SQL schema drafting saved substantial time and allowed every slice to end with a clean lint, type-check, test, and production build pass.

However, I explicitly refused to trust AI output blindly in three areas: (1) core financial arithmetic and anti-double-counting invariants, which I verified manually on paper and locked down with exact numeric assertions in `tests/cost-engine.test.ts`; (2) PII isolation boundaries, where I insisted on physically splitting `public.reports` and `public.leads` plus explicit PostgREST column projections instead of client-side filtering; and (3) security/accessibility edge cases.

One concrete mistake caught during review happened in the initial model catalog draft and UI pass: DeepSeek's live December 2026 API docs only list two V4 models (`DeepSeek-V4-Pro` and `DeepSeek-V4.1-Flash`), which initially left DeepSeek short of the required 3-tier (`flagship`, `mid-tier`, `smallest`) catalog structure. Catching that mismatch early prompted adding `DeepSeek-R1-Distill-Llama-8B` (and testing its `$0` caching/batch fallback explicitly). Similarly, auditing for Lighthouse caught muted `text-slate-500` labels/placeholders below 4.5:1 contrast and a missing favicon icon entry that would have produced a `/favicon.ico` 404 penalty in Best Practices.

---

## 5. Self-Ratings (1–10)

- **Discipline (9/10):** I kept every slice strictly scoped without jumping ahead, ran `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` at every boundary, and refused to fabricate customer interviews or metrics where real human work is required.
- **Code Quality (9/10):** Strict TypeScript types, pure zero-side-effect cost engine logic, Zod validation at every external boundary, physical PII table separation, and 28 fast deterministic Vitest tests make the codebase genuinely maintainable.
- **Design Sense (8/10):** The dark Slate/Zinc visual hierarchy with `#2563EB` electric blue, `#10B981` emerald savings highlights, `#00F0FF` cyber-teal inferred badges, and Flexbox Satori OG cards looks crisp and screenshot-ready, though real-world user testing could refine mobile form density further.
- **Problem-Solving (9/10):** Resolving sequential anti-double-counting across five levers, enforcing a hard `<= $5/day` intake spend ceiling, and replacing heavy charting libraries with a 7 kB accessible SVG component balanced correctness, cost safety, and mobile speed effectively.
- **Product Thinking (8/10):** Refusing to pitch a sales call on `< $50/mo` stacks, forcing human review of `Inferred` badges before calculating costs, and stripping PII at the database layer directly build trust with skeptical technical buyers, with further upside once live customer interviews sharpen the defaults.
