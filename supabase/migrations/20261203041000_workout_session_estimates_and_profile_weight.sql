alter table public.profiles
  add column if not exists body_weight_kg numeric;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_body_weight_kg_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_body_weight_kg_check
      check (body_weight_kg is null or body_weight_kg between 20 and 400);
  end if;
end;
$$;

alter table public.workout_sessions
  add column if not exists duration_minutes integer,
  add column if not exists body_weight_kg numeric,
  add column if not exists intensity text,
  add column if not exists estimated_calories integer;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'workout_sessions_estimate_values_check'
      and conrelid = 'public.workout_sessions'::regclass
  ) then
    alter table public.workout_sessions
      add constraint workout_sessions_estimate_values_check
      check (
        (
          duration_minutes is null
          and body_weight_kg is null
          and intensity is null
          and estimated_calories is null
        )
        or (
          duration_minutes is not null
          and body_weight_kg is not null
          and intensity is not null
          and estimated_calories is not null
          and duration_minutes between 1 and 600
          and body_weight_kg between 20 and 400
          and intensity in ('light', 'moderate', 'vigorous')
          and estimated_calories >= 0
        )
      );
  end if;
end;
$$;
