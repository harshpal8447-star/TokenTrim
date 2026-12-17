# Landing Page Copy (`LANDING_COPY.md`)

## Hero Headline *(7 words — limit ≤ 10 words)*

**Cut your LLM bill without cutting quality.**

## Subheadline *(21 words — limit ≤ 25 words)*

Compare 19 models across 6 providers with deterministic model downgrade, prompt caching, batching, routing, and committed-capacity math—zero login required.

## Primary CTA Copy

- **Calculator Submit CTA:** `Calculate Savings`
- **Optional AI Shortcut CTA:** `Extract Workload with AI`
- **Post-Results High-Savings CTA (`> $1,000/mo`):** `Book a Call with Meterline`
- **Post-Results Moderate-Savings CTA (`$50–$1,000/mo`):** `Save & Share Report`
- **Post-Results Already-Efficient CTA (`< $50/mo`):** `Notify me when prices drop for my stack`

---

## Social Proof Block *(MOCKED — replace with verified customer quotes & logos post-launch)*

> **[MOCKED SOCIAL PROOF — FOR PRE-LAUNCH LAYOUT ONLY]**
>
> **Trusted by engineering teams auditing $2M+ in monthly LLM spend** *(mocked metric)*
>
> - *"We ran our support bot and nightly classifier through TokenTrim in two minutes and found $3,400/mo in prompt caching and model-tier waste before our Q4 board meeting."* — **Mocked Testimonial, VP Engineering at Series B SaaS**
> - *"The first LLM calculator that didn't double-count caching on a model it already told us to replace."* — **Mocked Testimonial, Staff AI Infrastructure Engineer**
> - **Placeholder Logo Strip (Mocked):** `[Northstar Support] · [KiteOps] · [LedgerFlow] · [SignalStack]`

---

## Frequently Asked Questions (5 Real Questions)

### 1. Is my data stored?
**Not unless you explicitly save or share a report.** Manual workload calculations run 100% deterministically in your browser and persist only in your browser's `localStorage`. If you use the optional Plain-English AI Intake, your short text snippet (≤ 1,000 characters) is sent server-side solely to extract form fields and is not persisted to our database. If you later click **Save & Share Report**, we store your sanitized workloads and savings in `public.reports` and isolate your email, company name, role, and spend band in a separate `public.leads` table—public `/report/[id]` URLs never expose any PII.

### 2. How accurate is this?
**Token math is 100% deterministic—no AI guesses your bill.** Every per-1M token, prompt-caching, and batch rate is verified directly against official provider pricing pages (see `PRICING_SOURCES.md`), and levers apply sequentially on the surviving active model so discounts never double-count. Three real-world variables remain explicit assumptions shown right on your report: an 85% cache hit rate on your repeated prefix share, a 30% easy-request routing split on classification/extraction workloads, and an assumed flat 20% Meterline committed-capacity discount on post-optimization spend ≥ $250/mo. Treat the output as a high-confidence engineering estimate to validate on a 100-prompt eval sample.

### 3. Do you double-count prompt caching, batching, and model downgrades?
**Never.** TokenTrim applies each lever sequentially in strict order: Baseline → Model Downgrade → Prompt Caching (only on the active surviving model) → Batch Pricing (only on post-caching spend) → 30% Routing Split (only on post-batch spend) → Committed Capacity (20% on remaining post-optimization spend). If a model does not support prompt caching or batch APIs (such as serverless `DeepSeek-R1-Distill-Llama-8B`), that lever cleanly returns `$0`.

### 4. What if my LLM stack is already cheap and well-optimized?
**We will tell you honestly.** TokenTrim never invents fake savings or upgrades you to a pricier model. If your stack saves less than `$50/month` (or `$0/month`), we skip the sales pitch completely and offer a free alert to notify you when providers cut prices for your models.

### 5. Do I need to create an account or paste my OpenAI/Anthropic API key?
**No.** TokenTrim requires zero login, zero OAuth, and zero provider API keys. Enter your rough request volume and token averages (or describe them in plain English) and view your complete breakdown immediately before ever being asked for an email address.
