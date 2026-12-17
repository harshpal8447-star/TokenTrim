# Pricing Sources

All token, prompt caching, and batch pricing rates in [`src/lib/models.ts`](./src/lib/models.ts) are verified per 1,000,000 tokens in USD across all 6 providers (Flagship, Mid-tier, and Smallest models for every provider). Batch/off-peak discounts are modeled at 50% off surviving post-caching cost only where supported by the provider.

## OpenAI
checked 2026-12-17
GPT-6-Astra: input $10.00 / output $50.00 per 1M tokens https://openai.com/api/pricing/
Prompt caching: write $10.00 / read $1.00 per 1M tokens https://openai.com/api/pricing/ checked 2026-12-17
GPT-6.1-Sol: input $2.00 / output $10.00 per 1M tokens https://openai.com/api/pricing/
Prompt caching: write $2.00 / read $0.20 per 1M tokens https://openai.com/api/pricing/ checked 2026-12-17
GPT-6-Luna: input $0.10 / output $0.50 per 1M tokens https://openai.com/api/pricing/
Prompt caching: write $0.10 / read $0.01 per 1M tokens https://openai.com/api/pricing/ checked 2026-12-17
Batch API: 50% discount on 24h asynchronous completion window https://platform.openai.com/docs/guides/batch checked 2026-12-17

## Anthropic
checked 2026-12-17
Claude Fable 5.2: input $8.00 / output $40.00 per 1M tokens https://www.anthropic.com/pricing
Prompt caching: write $10.00 / read $0.80 per 1M tokens https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching checked 2026-12-17
Claude Opus 5.5: input $4.00 / output $20.00 per 1M tokens https://www.anthropic.com/pricing
Prompt caching: write $5.00 / read $0.40 per 1M tokens https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching checked 2026-12-17
Claude Sonnet 5.5: input $2.00 / output $10.00 per 1M tokens https://www.anthropic.com/pricing
Prompt caching: write $2.50 / read $0.20 per 1M tokens https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching checked 2026-12-17
Claude Haiku 5.5: input $0.10 / output $0.50 per 1M tokens https://www.anthropic.com/pricing
Prompt caching: write $0.125 / read $0.01 per 1M tokens https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching checked 2026-12-17
Batch API: 50% discount on Message Batches (24h window) https://docs.anthropic.com/en/docs/build-with-claude/message-batches checked 2026-12-17

## Google Gemini
checked 2026-12-17
Gemini 3.5 Pro: input $2.00 / output $10.00 per 1M tokens https://ai.google.dev/gemini-api/docs/pricing
Prompt caching: write $2.00 / read $0.20 per 1M tokens https://ai.google.dev/gemini-api/docs/caching checked 2026-12-17
Gemini 3.5 Flash: input $1.50 / output $7.50 per 1M tokens https://ai.google.dev/gemini-api/docs/pricing
Prompt caching: write $1.50 / read $0.15 per 1M tokens https://ai.google.dev/gemini-api/docs/caching checked 2026-12-17
Gemini 3.5 Flash-Lite: input $0.10 / output $0.40 per 1M tokens https://ai.google.dev/gemini-api/docs/pricing
Prompt caching: write $0.10 / read $0.01 per 1M tokens https://ai.google.dev/gemini-api/docs/caching checked 2026-12-17
Batch API: 50% discount for asynchronous batch jobs https://ai.google.dev/gemini-api/docs/batch-mode checked 2026-12-17

## Mistral AI
checked 2026-12-17
Mistral Large 4: input $0.70 / output $2.10 per 1M tokens https://mistral.ai/pricing
Prompt caching: write $0.70 / read $0.07 per 1M tokens https://docs.mistral.ai/capabilities/prompt_caching/ checked 2026-12-17
Mistral Small 4: input $0.15 / output $0.60 per 1M tokens https://mistral.ai/pricing
Prompt caching: write $0.15 / read $0.015 per 1M tokens https://docs.mistral.ai/capabilities/prompt_caching/ checked 2026-12-17
Ministral 3: input $0.10 / output $0.10 per 1M tokens https://mistral.ai/pricing
Prompt caching: write $0.10 / read $0.01 per 1M tokens https://docs.mistral.ai/capabilities/prompt_caching/ checked 2026-12-17
Batch API: 50% discount for 24h async batch inference https://docs.mistral.ai/capabilities/batch/ checked 2026-12-17

## DeepSeek
checked 2026-12-17
DeepSeek-V4-Pro: input $1.32 / output $3.96 per 1M tokens https://api-docs.deepseek.com/quick_start/pricing
Prompt caching: write $1.32 / read $0.044 per 1M tokens https://api-docs.deepseek.com/quick_start/pricing checked 2026-12-17
DeepSeek-V4.1-Flash: input $0.30 / output $1.20 per 1M tokens https://api-docs.deepseek.com/quick_start/pricing
Prompt caching: write $0.30 / read $0.006 per 1M tokens https://api-docs.deepseek.com/quick_start/pricing checked 2026-12-17
DeepSeek-R1-Distill-Llama-8B: input $0.07 / output $0.14 per 1M tokens https://openrouter.ai/deepseek/deepseek-r1-distill-llama-8b
Prompt caching: write $0.07 / read $0.07 per 1M tokens (unsupported on serverless distill endpoints; engine falls back to $0 caching savings) https://openrouter.ai/deepseek/deepseek-r1-distill-llama-8b checked 2026-12-17
Off-Peak / Batch Pricing: 50% off-peak discount (17h/day + weekends UTC) on V4-Pro and V4.1-Flash; unsupported (0%) on serverless DeepSeek-R1-Distill-Llama-8B https://api-docs.deepseek.com/quick_start/pricing checked 2026-12-17

## Open-Weight Hosted (Groq/Together)
checked 2026-12-17
Llama 3.1 405B: input $2.66 / output $2.66 per 1M tokens https://www.together.ai/pricing
Prompt caching: write $2.66 / read $2.66 per 1M tokens (unsupported on serverless 405B endpoints; engine falls back to $0 caching savings) https://www.together.ai/pricing checked 2026-12-17
Llama 3.1 70B: input $0.59 / output $0.59 per 1M tokens https://groq.com/pricing
Prompt caching: write $0.59 / read $0.295 per 1M tokens https://groq.com/pricing checked 2026-12-17
Llama 3.1 8B: input $0.05 / output $0.05 per 1M tokens https://groq.com/pricing
Prompt caching: write $0.05 / read $0.025 per 1M tokens https://groq.com/pricing checked 2026-12-17
Batch API: 50% discount on async batch pipelines https://www.together.ai/pricing checked 2026-12-17
