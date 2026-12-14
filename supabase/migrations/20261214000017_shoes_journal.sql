-- Running shoes: total distance = start_km + the runs logged with the shoe.
create table public.shoes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  name       text not null,
  start_km   numeric not null default 0 check (start_km >= 0),
  limit_km   numeric check (limit_km > 0),
  retired    boolean not null default false,
  created_at timestamptz not null default now()
);
create index shoes_user on public.shoes (user_id, created_at);

alter table public.shoes enable row level security;
create policy "owner_all" on public.shoes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.workouts add column shoe_id uuid references public.shoes on delete set null;
create index workouts_shoe on public.workouts (shoe_id);

-- Journal: free text, one entry per day.
create table public.journal_entries (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  date       date not null,
  body       text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

alter table public.journal_entries enable row level security;
create policy "owner_all" on public.journal_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
