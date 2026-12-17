# Product Metrics (`METRICS.md`)

## North Star Metric

**Monthly Qualified High-Savings Reports Saved (`> $1,000/month` identified savings with a verified work email).**

TokenTrim is an episodic FinOps audit tool—a healthy engineering team uses it two to four times a year (during budget reviews, traffic spikes, or major model releases), never daily. Measuring Daily Active Users (DAU) would reward noisy tinkering rather than real commercial intent. Counting saved reports with `> $1,000/month` in deterministic savings and a verified work email captures both **genuine user value** (the breakdown was credible enough to save and share internally) and **qualified Meterline pipeline** (the stack is large enough for committed capacity and routing to pay off).

---

## Three Driving Input Metrics

1. **Calculator Completion Rate (`savings_calculated / landing_view`):** Measures whether visitors trust the form enough to configure real workloads (via Plain-English intake or manual entry) and run the deterministic engine. Target: **≥ 30%**.
2. **High-Savings Lead Capture Rate (`report_saved[savings > $1k] / savings_calculated[savings > $1k]`):** Measures whether the Results Page (lever chart, 1-sentence reasons, Top-3 comparison table, and Meterline CTA) earns enough technical credibility for an engineer to submit their email and request a call or share link. Target: **≥ 20%**.
3. **Share-Link Viral Lift (`sessions_from_public_report / reports_saved`):** Measures organic distribution—how many new engineering teammates or X/LinkedIn readers click through a PII-free `/report/[id]` card and run their own workload. Target: **≥ 0.4 new runs per saved report**.

---

## What to Instrument First (Day 1 Analytics)

Instrument five privacy-safe, PII-free server/client events before adding any funnel complexity:

1. `plain_english_extracted` (`ok`, `error_code`, `workload_count`, `latency_ms`) — tracks AI intake utility and fallback rate.
2. `savings_calculated` (`line_count`, `cta_mode`, `savings_band`, `used_example_preset`) — separates real stacks from example clicks.
3. `report_saved` (`intent`, `cta_mode`, `savings_band`, `email_sent`) — feeds the North Star metric directly.
4. `public_report_viewed` (`report_id`, `referrer_domain`) — tracks `/report/[id]` sharing velocity.
5. `meterline_call_booked` (`report_id`, `savings_band`) — closes the loop from report to revenue.

---

## Pivot / Change-in-Direction Trigger

After **500 non-example calculations** (or **30 days post-launch**), if **High-Savings Lead Capture Rate stays below 8%** OR **Qualified Lead → Meterline Call Booked stays below 10%**, we change direction. Low capture despite strong calculations means engineers either distrust our benchmark tiers or need a sharper deliverable (such as an exportable Markdown/PDF RFC for CFO sign-off or a live 50-prompt eval runner rather than static tier tables).
