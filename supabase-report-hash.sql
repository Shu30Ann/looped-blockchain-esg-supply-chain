create extension if not exists pgcrypto;

create table if not exists public.supplier_access (
  id uuid primary key default gen_random_uuid(),
  wallet_address text not null unique,
  supplier_name text not null,
  access_note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.report_submissions (
  id uuid primary key default gen_random_uuid(),
  wallet_address text not null,
  supplier_name text not null,
  reporting_period text not null,
  supplier_emissions text not null default '',
  supplier_certificate text not null default '',
  manufacturer_emissions text not null default '',
  manufacturer_energy text not null default '',
  manufacturer_renewable text not null default '',
  logistics_fuel text not null default '',
  logistics_distance text not null default '',
  logistics_weight text not null default '',
  report_hash text,
  report_cid text,
  report_url text,
  evidence_cid text,
  evidence_url text,
  evidence_file_name text,
  evidence_file_type text,
  evidence_size bigint,
  tx_hash text,
  chain_submitted_at timestamptz,
  status text not null default 'Submitted',
  created_at timestamptz not null default now()
);

alter table public.report_submissions add column if not exists report_hash text;
alter table public.report_submissions add column if not exists report_cid text;
alter table public.report_submissions add column if not exists report_url text;
alter table public.report_submissions add column if not exists evidence_cid text;
alter table public.report_submissions add column if not exists evidence_url text;
alter table public.report_submissions add column if not exists evidence_file_name text;
alter table public.report_submissions add column if not exists evidence_file_type text;
alter table public.report_submissions add column if not exists evidence_size bigint;
alter table public.report_submissions add column if not exists tx_hash text;
alter table public.report_submissions add column if not exists chain_submitted_at timestamptz;

comment on column public.report_submissions.report_hash is
'Keccak256 hash of the immutable ESG report payload used for tamper verification.';

comment on column public.report_submissions.report_cid is
'IPFS CID returned by Pinata for the immutable ESG report snapshot JSON.';

comment on column public.report_submissions.report_url is
'Gateway URL for the pinned ESG report snapshot JSON.';

comment on column public.report_submissions.evidence_cid is
'Optional IPFS CID returned by Pinata for the uploaded supplier verification evidence file.';

comment on column public.report_submissions.evidence_url is
'Gateway URL for the uploaded supplier verification evidence file.';

comment on column public.report_submissions.evidence_file_name is
'Original filename for the uploaded supplier verification evidence.';

comment on column public.report_submissions.evidence_file_type is
'Browser MIME type for the uploaded supplier verification evidence.';

comment on column public.report_submissions.evidence_size is
'Original evidence file size in bytes.';

comment on column public.report_submissions.tx_hash is
'Optional blockchain transaction hash if the report hash is anchored on-chain.';

comment on column public.report_submissions.chain_submitted_at is
'Timestamp returned from the blockchain when the report hash was anchored.';

create index if not exists supplier_access_wallet_address_idx
on public.supplier_access (wallet_address);

create index if not exists report_submissions_wallet_address_idx
on public.report_submissions (wallet_address);

create index if not exists report_submissions_created_at_idx
on public.report_submissions (created_at desc);

create index if not exists report_submissions_report_hash_idx
on public.report_submissions (report_hash);

alter table public.supplier_access enable row level security;
alter table public.report_submissions enable row level security;

drop policy if exists "supplier_access_select_all" on public.supplier_access;
create policy "supplier_access_select_all"
on public.supplier_access
for select
to anon, authenticated
using (true);

drop policy if exists "supplier_access_insert_all" on public.supplier_access;
create policy "supplier_access_insert_all"
on public.supplier_access
for insert
to anon, authenticated
with check (true);

drop policy if exists "report_submissions_select_all" on public.report_submissions;
create policy "report_submissions_select_all"
on public.report_submissions
for select
to anon, authenticated
using (true);

drop policy if exists "report_submissions_insert_all" on public.report_submissions;
create policy "report_submissions_insert_all"
on public.report_submissions
for insert
to anon, authenticated
with check (true);

drop policy if exists "report_submissions_update_all" on public.report_submissions;
create policy "report_submissions_update_all"
on public.report_submissions
for update
to anon, authenticated
using (true)
with check (true);
