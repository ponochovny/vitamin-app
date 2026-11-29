alter table public.user_drink_types
  drop constraint if exists user_drink_types_kind_check;

alter table public.user_drink_types
  add constraint user_drink_types_kind_check
  check (kind in ('coffee', 'tea', 'milk', 'other'));
