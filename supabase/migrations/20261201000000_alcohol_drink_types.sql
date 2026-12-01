alter table public.user_drink_types
  drop constraint if exists user_drink_types_kind_check;

alter table public.user_drink_types
  add constraint user_drink_types_kind_check
  check (kind in ('coffee', 'tea', 'milk', 'other', 'alcohol'));

alter table public.drinks
  drop constraint if exists drinks_type_requires_name_check;

alter table public.drinks
  add constraint drinks_type_requires_name_check
  check (
    drink_type_id is null
    or (
      kind in ('coffee', 'tea', 'milk', 'other', 'alcohol')
      and drink_name is not null
      and char_length(btrim(drink_name)) between 1 and 120
    )
  );
