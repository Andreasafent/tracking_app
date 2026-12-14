-- One-off future payments (not subscriptions). They live apart from `expenses`, so nothing is
-- counted as spent until they're paid; paying one creates the expense and removes the plan.
create table public.planned_payments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null,
  amount      numeric check (amount >= 0),   -- unknown until paid is fine
  due_date    date not null,
  category_id uuid references public.expense_categories on delete set null,
  created_at  timestamptz not null default now()
);
create index planned_payments_user_due on public.planned_payments (user_id, due_date);
create index planned_payments_category on public.planned_payments (category_id);

alter table public.planned_payments enable row level security;
create policy "owner_all" on public.planned_payments for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
