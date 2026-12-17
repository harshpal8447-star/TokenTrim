# Model Quality Tiers & Benchmark Rationale

TokenTrim maps each of the 19 catalog models to a task-specific quality tier (`frontier`, `mid`, or `small`) across all 6 supported task types. This mapping governs the deterministic **Model Downgrade** lever in [`src/lib/models.ts`](./src/lib/models.ts) and [`src/lib/cost-engine.ts`](./src/lib/cost-engine.ts):

- **`must_stay_frontier`**: Only models rated `frontier` for the selected task type are eligible.
- **`good_enough`**: Models rated `frontier` or `mid` for the selected task type are eligible.
- **`cheapest_that_works`**: All models (`frontier`, `mid`, or `small`) are eligible.

---

## Complete Task × Model Tier Matrix

| Provider | Model | Catalog Tier | `chat` | `classification_extraction` | `summarisation` | `code_generation` | `rag_qa` | `agentic_multi_step` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| OpenAI | GPT-6-Astra | Flagship | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| OpenAI | GPT-6.1-Sol | Mid-tier | `frontier` | `frontier` | `frontier` | `mid` | `frontier` | `mid` |
| OpenAI | GPT-6-Luna | Smallest | `small` | `mid` | `mid` | `small` | `small` | `small` |
| Anthropic | Claude Fable 5.2 | Flagship | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| Anthropic | Claude Opus 5.5 | Flagship | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| Anthropic | Claude Sonnet 5.5 | Mid-tier | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `mid` |
| Anthropic | Claude Haiku 5.5 | Smallest | `mid` | `mid` | `mid` | `small` | `mid` | `small` |
| Google | Gemini 3.5 Pro | Flagship | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| Google | Gemini 3.5 Flash | Mid-tier | `mid` | `frontier` | `frontier` | `mid` | `frontier` | `mid` |
| Google | Gemini 3.5 Flash-Lite | Smallest | `small` | `mid` | `small` | `small` | `small` | `small` |
| Mistral | Mistral Large 4 | Flagship | `frontier` | `frontier` | `frontier` | `mid` | `frontier` | `mid` |
| Mistral | Mistral Small 4 | Mid-tier | `mid` | `mid` | `mid` | `small` | `mid` | `small` |
| Mistral | Ministral 3 | Smallest | `small` | `small` | `small` | `small` | `small` | `small` |
| DeepSeek | DeepSeek-V4-Pro | Flagship | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| DeepSeek | DeepSeek-V4.1-Flash | Mid-tier | `mid` | `mid` | `mid` | `mid` | `mid` | `mid` |
| DeepSeek | DeepSeek-R1-Distill-Llama-8B | Smallest | `small` | `small` | `small` | `small` | `small` | `small` |
| Open-Weight | Llama 3.1 405B | Flagship | `mid` | `mid` | `mid` | `mid` | `mid` | `small` |
| Open-Weight | Llama 3.1 70B | Mid-tier | `mid` | `mid` | `mid` | `small` | `mid` | `small` |
| Open-Weight | Llama 3.1 8B | Smallest | `small` | `small` | `small` | `small` | `small` | `small` |

---

## Benchmark Sources & Reference Leaderboards

Tier placements synthesize public evaluation suites and provider model documentation:

1. **General Chat & Instruction Following (`chat`):**
   - Chatbot Arena / LMArena Leaderboard: https://lmarena.ai/
   - Artificial Analysis Quality & Price-Performance Index: https://artificialanalysis.ai/
2. **Code Generation (`code_generation`):**
   - SWE-bench Verified: https://www.swebench.com/
   - LiveCodeBench: https://livecodebench.github.io/
   - Aider Polyglot Coding Leaderboard: https://aider.chat/docs/leaderboards/
3. **Agentic / Multi-Step Tool Use (`agentic_multi_step`):**
   - τ-bench (Sierra Research): https://github.com/sierra-research/tau-bench
   - Berkeley Function-Calling Leaderboard (BFCL): https://gorilla.cs.berkeley.edu/leaderboard.html
4. **RAG / Long-Context Q&A & Summarisation (`rag_qa`, `summarisation`):**
   - RULER Long-Context Benchmark: https://github.com/NVIDIA/RULER
   - Vectara Hallucination Evaluation Leaderboard (HHEM): https://github.com/vectara/hallucination-leaderboard
5. **Structured Classification & Extraction (`classification_extraction`):**
   - JSONSchemaBench & structured output compliance reports from OpenAI, Anthropic, Google, Mistral, and DeepSeek documentation:
     - https://openai.com/api/pricing/
     - https://www.anthropic.com/pricing
     - https://ai.google.dev/gemini-api/docs/models
     - https://docs.mistral.ai/getting-started/models/
     - https://api-docs.deepseek.com/

---

## Where Engineering Judgment Was Applied

Public leaderboards measure general benchmarks rather than every company's private eval set, so TokenTrim explicitly documents five judgment calls:

1. **Task-Asymmetric Frontier Bars:** `Mistral Large 4` ($0.70/$2.10) and `GPT-6.1-Sol` ($2/$10) deliver frontier-grade fidelity on grounded `chat`, `rag_qa`, `summarisation`, and `classification_extraction`, where context grounding dominates raw reasoning. On `code_generation` and `agentic_multi_step`, however, we hold a stricter bar (`mid`) so users requesting `"must stay frontier"` for coding or agents are only routed to top SWE-bench/BFCL performers (`DeepSeek-V4-Pro`, `Claude Sonnet 5.5`, `Gemini 3.5 Pro`, `Claude Opus 5.5`, `Claude Fable 5.2`, `GPT-6-Astra`).
2. **Legacy Open-Weight 405B Placement:** Although `Llama 3.1 405B` is Meta's flagship in the Llama 3.1 series, December 2026 frontier proprietary and DeepSeek V4 models outscore it meaningfully on coding and multi-step tool calling. We rate it `mid` on most tasks and `small` on `agentic_multi_step` so TokenTrim never mistakenly recommends an outdated expensive open-weight model as a frontier upgrade.
3. **Small-Model Competence on Extraction (`mid`):** `Gemini 3.5 Flash-Lite`, `GPT-6-Luna`, and `Claude Haiku 5.5` achieve > 95% schema compliance and near-frontier F1 on deterministic JSON extraction and ticket tagging; we rate them `mid` for `classification_extraction` so `"good enough is fine"` captures steep real-world cost reductions without degrading structured tagging quality.
4. **30% Routing Split Assumption (`ROUTING_SPLIT_SHARE = 0.30`):** For `classification_extraction` workloads running on a frontier or mid-tier primary model, TokenTrim models routing the 30% easiest/highest-confidence queries (e.g., short unambiguous inputs filtered by a lightweight confidence router) to the cheapest smallest model (`Llama 3.1 8B`), leaving 70% on the primary model. This conservative 30% split reflects published cascade-routing benchmarks (FrugalGPT / RouteLLM) while leaving safety margin for hard edge cases.
5. **Data Residency & Provider Trade-Offs:** Cost alone does not decide production migration — e.g., `DeepSeek-V4-Pro` is the lowest-cost frontier coding model, but regulated US/EU enterprises may prefer `Gemini 3.5 Pro`, `Claude Sonnet 5.5`, or `Mistral Large 4`. Rather than hiding cheaper models, TokenTrim surfaces the **Top 3 Model Options** table with explicit trade-off summaries on every line so teams can pick their best price/compliance point.
