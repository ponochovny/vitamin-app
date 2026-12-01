create table if not exists public.workout_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  exercises jsonb not null,
  created_at timestamptz not null default now(),
  constraint workout_templates_name_length_check
    check (char_length(btrim(name)) between 1 and 80),
  constraint workout_templates_exercises_array_check
    check (
      case
        when jsonb_typeof(exercises) = 'array' then jsonb_array_length(exercises) > 0
        else false
      end
    )
);

create index if not exists workout_templates_user_created_at_idx
  on public.workout_templates (user_id, created_at desc);

alter table public.workout_templates enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'workout_templates'
      and policyname = 'workout_templates_owner'
  ) then
    create policy workout_templates_owner
      on public.workout_templates
      for all to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end;
$$;
