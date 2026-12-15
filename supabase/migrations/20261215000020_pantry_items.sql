-- Things kept in the ΑΠΟΘΗΚΗ that are not foods (bathroom, cleaning...): typed by hand, in any unit,
-- never touched by the meals in MACROS.
create table public.pantry_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  name       text not null check (btrim(name) <> ''),
  unit       text not null default 'τεμ' check (btrim(unit) <> ''),
  stock_min  numeric check (stock_min >= 0),   -- warn when this much or less is left; null = no warning
  created_at timestamptz not null default now()
);
create index pantry_items_user_idx on public.pantry_items (user_id, created_at);

alter table public.pantry_items enable row level security;
create policy "owner_all" on public.pantry_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- A move belongs to a food or to one of these items, and its unit is free text now: the one
-- the amount was given in (moves in a unit the item no longer uses are ignored).
alter table public.stock_moves
  alter column food_id drop not null,
  add column item_id uuid references public.pantry_items on delete cascade,
  drop constraint stock_moves_unit_check,
  add constraint stock_moves_unit_check check (btrim(unit) <> ''),
  add constraint stock_moves_one_owner check (num_nonnulls(food_id, item_id) = 1);
create index stock_moves_item_idx on public.stock_moves (item_id);
