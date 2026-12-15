-- STREAK: a weight goal, and the day the "next kilo" counter starts from.
alter table public.app_settings
  add column goal_weight numeric check (goal_weight > 0),
  add column kilo_start date;

update public.app_settings set kilo_start = '2026-12-15' where kilo_start is null;
