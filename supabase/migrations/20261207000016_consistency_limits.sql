-- STREAK colours: how far from the day's calorie target (kcal below / above) still counts
-- as green, and how far as yellow. Anything further out is red.
alter table public.app_settings
  add column green_under  integer not null default 200 check (green_under >= 0),
  add column green_over   integer not null default 50  check (green_over >= 0),
  add column yellow_under integer not null default 300,
  add column yellow_over  integer not null default 100,
  add constraint app_settings_yellow_wider check (yellow_under >= green_under and yellow_over >= green_over);
