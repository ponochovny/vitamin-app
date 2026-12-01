create table if not exists public.user_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  group_key text not null default 'other',
  name_key text generated always as (lower(btrim(name))) stored,
  created_at timestamptz not null default now(),
  constraint user_exercises_name_length_check
    check (char_length(btrim(name)) between 1 and 80),
  constraint user_exercises_group_key_check
    check (group_key in ('legs_glutes', 'back', 'chest', 'shoulders', 'arms', 'core', 'full_body', 'other')),
  constraint user_exercises_user_name_key
    unique (user_id, name_key)
);

alter table public.user_exercises enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'user_exercises'
      and policyname = 'user_exercises_owner'
  ) then
    create policy user_exercises_owner
      on public.user_exercises
      for all to authenticated
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end;
$$;
