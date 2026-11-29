-- MoveDeck Supabase Schema (Paste into Supabase SQL Editor & Click Run)
-- Strict Row-Level Security (RLS): each user can only access their own workouts & routine.

create table if not exists public.movedeck_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  is_pro boolean not null default false,
  palette text not null default 'blue',
  updated_at timestamptz not null default now()
);

create table if not exists public.movedeck_vaults (
  user_id uuid primary key references auth.users(id) on delete cascade,
  workouts jsonb not null default '[]'::jsonb,
  schedule jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.movedeck_profiles enable row level security;
alter table public.movedeck_vaults enable row level security;

create policy "Users manage own MoveDeck profile"
  on public.movedeck_profiles
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own MoveDeck vault"
  on public.movedeck_vaults
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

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
