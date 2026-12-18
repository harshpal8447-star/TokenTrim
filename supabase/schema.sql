-- TokenTrim (by Meterline) — Supabase PostgreSQL Schema
-- Separates public report payloads (`reports`) from private lead PII (`leads`)
-- so public `/report/[id]` queries NEVER touch email, company_name, role, or spend band.

create extension if not exists pgcrypto;

-- 1. Public optimization reports (ZERO PII stored in this table)
create table if not exists public.reports (
  id text primary key,
  workloads jsonb not null,
  results jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_reports_created_at
  on public.reports (created_at desc);

-- 2. Private lead capture records (strictly isolated from public report queries)
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  report_id text not null references public.reports(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 254),
  company_name text check (company_name is null or char_length(company_name) <= 120),
  role text check (role is null or char_length(role) <= 100),
  monthly_spend_band text check (
    monthly_spend_band is null
    or monthly_spend_band in (
      'under_1k',
      '1k_to_5k',
      '5k_to_25k',
      '25k_to_100k',
      'over_100k'
    )
  ),
  intent text not null default 'save_report' check (
    intent in ('save_report', 'book_call', 'price_drop_alert')
  ),
  created_at timestamptz not null default now()
);

create index if not exists idx_leads_report_id
  on public.leads (report_id);

create index if not exists idx_leads_created_at
  on public.leads (created_at desc);

-- Row Level Security: deny all direct anon/authenticated access; server routes
-- authenticate using SUPABASE_SERVICE_ROLE_KEY and query explicit columns only.
alter table public.reports enable row level security;
alter table public.leads enable row level security;

-- Defense-in-depth: revoke direct table privileges from anon/authenticated so
-- PostgREST rejects unauthorized requests outright while service_role retains full access.
revoke all on table public.reports, public.leads from anon, authenticated;
