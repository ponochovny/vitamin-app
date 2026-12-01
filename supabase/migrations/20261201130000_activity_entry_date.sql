alter table public.activities
  add column if not exists entry_date date;

alter table public.activities
  add column if not exists idempotency_key text;

update public.activities
set entry_date = (recorded_at at time zone 'Europe/Kyiv')::date
where entry_date is null;

alter table public.activities
  alter column entry_date set default (current_timestamp at time zone 'Europe/Kyiv')::date;

alter table public.activities
  alter column entry_date set not null;

create unique index if not exists activities_idempotency_key_unique
  on public.activities(idempotency_key)
  where idempotency_key is not null;

create index if not exists activities_user_entry_date_idx
  on public.activities(user_id, entry_date, recorded_at desc);
