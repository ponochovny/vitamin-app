alter table public.products
  add column if not exists package_size numeric,
  add column if not exists package_unit text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'products_package_size_pair_check'
      and conrelid = 'public.products'::regclass
  ) then
    alter table public.products
      add constraint products_package_size_pair_check
      check (
        (package_size is null and package_unit is null)
        or (
          package_size is not null
          and package_unit is not null
          and package_size > 0
          and package_unit in ('g', 'ml')
        )
      );
  end if;
end;
$$;
