# Unit Economics (`UNIT_ECONOMICS.md`)

## Customer Value to Meterline (Assumptions & LTV)

Meterline sells committed LLM capacity and a multi-provider routing/caching gateway to mid-market and growth-stage software teams. For this model, we state explicit, conservative unit assumptions:

- **Average converted customer spend (post-optimization):** `$20,000/month` (`$240,000/year`) routed through Meterline (typically companies spending `$35,000–$60,000/month` before TokenTrim optimization).
- **Meterline monetization:** Meterline buys committed capacity at ~27% off list price, passes a flat ~20% discount to the customer, and retains a **7% net spread** plus a **$500/month platform fee** for routing/observability = **`$1,900/month` gross revenue (`$22,800 ARR`)** per customer.
- **Gross margin:** **80%** after gateway infrastructure, support, and billing overhead (`$1,520/month` gross profit per customer).
- **Retention:** **24-month average customer lifetime** (~4.2% monthly logo churn, conservative for multi-provider infrastructure).
- **Customer Lifetime Value (LTV):** `$1,520 × 24 = $36,480` per converted customer.

---

## Estimated CAC by GTM Channel

Even with `$0` paid ad spend, engineering, content, and founder sales time carry real opportunity cost (modeled at `$125/hr` blended founder/SE cost):

| Channel (from `GTM.md`) | Monthly Effort / Direct Cost | Expected Leads / Mo | Est. Customers / Mo | Implied Blended CAC |
| --- | --- | --- | --- | --- |
| Show HN, Reddit & Slack/Discord Teardowns | 12 hrs (`$1,500`) | 25 qualified reports | 1.5 | **`$1,000`** |
| Viral `/report/[id]` Share Loop (X, LinkedIn, Slack RFCs) | 4 hrs (`$500` infra/polish) | 20 qualified reports | 1.2 | **`$417`** |
| Direct Personalized Outreach to High-Bill Eng Leads | 15 hrs (`$1,875`) | 15 qualified reports | 1.5 | **`$1,250`** |
| Meterline VC Partner Portfolio Audits (Unique Channel) | 8 hrs (`$1,000`) | 20 qualified reports | 2.5 | **`$400`** |
| **Blended Portfolio (incl. 3 hrs sales call per close)** | **`$4,875` + sales time** | **80 qualified reports** | **6.7 customers** | **`~$1,100` fully loaded CAC** |

At `$36,480` LTV vs. `$1,100` fully loaded CAC, **LTV:CAC = 33:1** with **< 1 month payback** (`$1,520/mo` gross profit recovers `$1,100` CAC in month one). Even if paid search or sponsorships lift blended CAC to `$4,500` at scale, LTV:CAC stays above **8:1** with **3-month payback**.

---

## Conversion Rates Required for Profitability

Break-even (LTV:CAC = 3:1, allowing up to `$12,160` CAC) is forgiving, while healthy SaaS efficiency (`<$2,500` CAC) requires modest funnel conversion among high-savings (`> $1,000/mo`) reports:

- **Completed Report → Email Captured (`> $1k/mo` band):** **20%**
- **Qualified Email Lead → Discovery Call Booked:** **25%**
- **Call Booked → Paying Meterline Customer:** **25%**
- **End-to-End Qualified Report → Paying Customer:** `20% × 25% × 25%` = **1.25%** (or **6.25%** of captured qualified leads).

If lead-to-call falls below 10% or close rate drops under 15%, CAC climbs above `$4,000`—still profitable, though signaling a qualification mismatch.

---

## Math to Drive $1M ARR in 18 Months

At **`$22,800` average ARR per customer**, reaching **`$1,000,000 ARR`** requires **44 active paying customers** (roughly **50 total closed deals** over 18 months accounting for ~12% cumulative churn).

Working backward through the funnel over 18 months:
- **50 paying customers ÷ 18 months** ≈ **2.8 new customers/month** (ramping from 1/mo in Months 1–3 to 5/mo in Months 13–18).
- At **25% call-to-close**, Meterline needs **200 qualified calls booked** (~11 calls/month average).
- At **25% qualified-lead-to-call**, TokenTrim must capture **800 high-savings (`> $1,000/mo`) work-email leads** (~44/month average).
- At **20% report-to-lead capture**, TokenTrim needs **4,000 high-savings calculations** (~222/month, or ~450 total calculations/month including `< $1k/mo` stacks)—easily achievable via organic community launches, viral `/report/[id]` shares, and 10–15 VC portfolio audits per quarter.
