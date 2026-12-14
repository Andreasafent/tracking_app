-- ΑΠΟΘΗΚΗ. Stock is never stored: it is worked out from what was counted / bought / used by hand
-- (stock_moves) and the meals in MACROS whose time of day has passed.

-- stock_pieces: a food weighed in MACROS but kept by the piece (tomato): each meal takes one.
-- stock_min: warn when this much or less is left (in the unit the stock is kept in).
alter table public.foods
  add column stock_pieces boolean not null default false,
  add column stock_min    numeric check (stock_min >= 0);

-- count: "I have this much"; add: bought; use: eaten or thrown away outside MACROS.
-- unit is the one the amount was given in: moves in a unit the food no longer uses are ignored.
create table public.stock_moves (
  id      uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  food_id uuid not null references public.foods on delete cascade,
  kind    text not null check (kind in ('count', 'add', 'use')),
  amount  numeric not null check (amount >= 0),
  unit    text not null check (unit in ('g', 'piece')),
  at      timestamptz not null default now()
);
create index stock_moves_user_idx on public.stock_moves (user_id, at);
create index stock_moves_food_idx on public.stock_moves (food_id);

-- A correction of how many cooked servings of a recipe are left in the fridge.
create table public.cooked_counts (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users on delete cascade,
  batch_key text not null,
  portions  numeric not null check (portions >= 0),
  at        timestamptz not null default now()
);
create index cooked_counts_user_idx on public.cooked_counts (user_id, at);

-- When each meal of the day counts as eaten.
alter table public.app_settings
  add column breakfast_time time not null default '10:30',
  add column lunch_time     time not null default '15:00',
  add column dinner_time    time not null default '22:00',
  add column snack_time     time not null default '19:00';

do $$
declare t text;
begin
  foreach t in array array['stock_moves','cooked_counts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "owner_all" on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
