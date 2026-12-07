-- One row of preferences per user. countdown_date: the day ΓΕΝΙΚΑ counts down to.
create table public.app_settings (
  user_id        uuid primary key default auth.uid() references auth.users on delete cascade,
  countdown_date date
);

alter table public.app_settings enable row level security;

create policy "owner_all" on public.app_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
