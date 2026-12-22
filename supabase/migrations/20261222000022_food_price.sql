-- per kg for foods measured in grams, per piece for foods counted in pieces
alter table public.foods add column price numeric check (price >= 0);
