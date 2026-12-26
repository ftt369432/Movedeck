-- MoveDeck Hardened Supabase Schema (Paste into Supabase SQL Editor & Click Run)
-- Strict Row-Level Security (RLS) + Server-Only Entitlements + VIP/Admin Allowlist

create table if not exists public.movedeck_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  is_pro boolean not null default false,
  access_tier text not null default 'free' check (access_tier in ('free', 'pro', 'vip', 'admin')),
  pulls_used integer not null default 0,
  palette text not null default 'blue',
  updated_at timestamptz not null default now()
);

-- Idempotent migration columns for existing deployments
alter table public.movedeck_profiles add column if not exists access_tier text not null default 'free';
alter table public.movedeck_profiles add column if not exists pulls_used integer not null default 0;

create table if not exists public.movedeck_vaults (
  user_id uuid primary key references auth.users(id) on delete cascade,
  workouts jsonb not null default '[]'::jsonb,
  schedule jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- VIP / Admin Allowlist: ONLY editable in Supabase Dashboard or via service_role.
-- Add your email (role='admin') and anyone you grant full access to (role='vip').
create table if not exists public.movedeck_vip_allowlist (
  email text primary key,
  role text not null default 'vip' check (role in ('vip', 'admin')),
  note text,
  created_at timestamptz not null default now()
);

alter table public.movedeck_profiles enable row level security;
alter table public.movedeck_vaults enable row level security;
alter table public.movedeck_vip_allowlist enable row level security;

-- Drop old permissive policy if upgrading
drop policy if exists "Users manage own MoveDeck profile" on public.movedeck_profiles;
drop policy if exists "Users read own MoveDeck profile" on public.movedeck_profiles;
drop policy if exists "Users insert own MoveDeck profile" on public.movedeck_profiles;
drop policy if exists "Users update own MoveDeck palette" on public.movedeck_profiles;

create policy "Users read own MoveDeck profile"
  on public.movedeck_profiles for select
  using (auth.uid() = user_id);

create policy "Users insert own MoveDeck profile"
  on public.movedeck_profiles for insert
  with check (auth.uid() = user_id and is_pro = false and access_tier = 'free' and pulls_used = 0);

create policy "Users update own MoveDeck palette"
  on public.movedeck_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Anti-tamper trigger: blocks ANY non-service-role client from modifying is_pro, access_tier, or pulls_used
create or replace function public.protect_movedeck_entitlements()
returns trigger
language plpgsql
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    if TG_OP = 'INSERT' then
      new.is_pro := false;
      new.access_tier := 'free';
      new.pulls_used := 0;
    elsif TG_OP = 'UPDATE' then
      new.is_pro := old.is_pro;
      new.access_tier := old.access_tier;
      new.pulls_used := old.pulls_used;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_movedeck_entitlements on public.movedeck_profiles;
create trigger trg_protect_movedeck_entitlements
  before insert or update on public.movedeck_profiles
  for each row execute function public.protect_movedeck_entitlements();

drop policy if exists "Users manage own MoveDeck vault" on public.movedeck_vaults;
create policy "Users manage own MoveDeck vault"
  on public.movedeck_vaults
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- No client policies on movedeck_vip_allowlist -> 100% locked to Supabase Dashboard & server service_role!

-- Apple Guideline 5.1.1(v) Account/Data Deletion Helper
create or replace function public.delete_my_movedeck_data()
returns void
language plpgsql
security definer
as $$
begin
  delete from public.movedeck_vaults where user_id = auth.uid();
  delete from public.movedeck_profiles where user_id = auth.uid();
end;
$$;

-- Owner / Builder Full Admin Access (edit or add VIP friends below):
insert into public.movedeck_vip_allowlist (email, role, note)
values ('apexcg25@gmail.com', 'admin', 'Builder / Owner')
on conflict (email) do update set role = excluded.role;


-- Master Owner Unlimited Admin Access
insert into public.formvault_vip_allowlist (email, role, note)
values
  ('apexcg25@gmail.com', 'admin', 'Master Owner'),
  ('pinnacleconsulting432@gmail.com', 'admin', 'Master Owner')
on conflict (email) do update set role = excluded.role;
