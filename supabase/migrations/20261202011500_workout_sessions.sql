create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  exercises jsonb not null,
  status text not null default 'active',
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workout_sessions_owner_pair_unique unique (id, user_id),
  constraint workout_sessions_name_length_check
    check (char_length(btrim(name)) between 1 and 80),
  constraint workout_sessions_status_check
    check (
      status in ('active', 'completed')
      and ((status = 'active' and completed_at is null) or (status = 'completed' and completed_at is not null))
    ),
  constraint workout_sessions_exercises_array_check
    check (
      case
        when jsonb_typeof(exercises) = 'array' then jsonb_array_length(exercises) > 0
        else false
      end
    )
);

create index if not exists workout_sessions_user_status_started_at_idx
  on public.workout_sessions (user_id, status, started_at desc);

create table if not exists public.workout_session_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  session_id uuid not null,
  exercise_id uuid not null,
  exercise_name text not null,
  set_number integer not null,
  reps integer not null,
  weight_kg numeric,
  completed_at timestamptz not null default now(),
  constraint workout_session_sets_owner_session_fkey
    foreign key (session_id, user_id)
    references public.workout_sessions (id, user_id)
    on delete cascade,
  constraint workout_session_sets_number_check check (set_number > 0),
  constraint workout_session_sets_reps_check check (reps > 0),
  constraint workout_session_sets_weight_check check (weight_kg is null or weight_kg >= 0),
  constraint workout_session_sets_exercise_name_check
    check (char_length(btrim(exercise_name)) between 1 and 80),
  constraint workout_session_sets_number_unique unique (session_id, exercise_id, set_number)
);

alter table public.workout_sessions enable row level security;
alter table public.workout_session_sets enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'workout_sessions'
      and policyname = 'workout_sessions_owner'
  ) then
    create policy workout_sessions_owner
      on public.workout_sessions
      for all to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'workout_session_sets'
      and policyname = 'workout_session_sets_owner_read'
  ) then
    create policy workout_session_sets_owner_read
      on public.workout_session_sets
      for select to authenticated
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'workout_session_sets'
      and policyname = 'workout_session_sets_active_session_write'
  ) then
    create policy workout_session_sets_active_session_write
      on public.workout_session_sets
      for all to authenticated
      using (
        (select auth.uid()) = user_id
        and exists (
          select 1
          from public.workout_sessions as sessions
          where sessions.id = workout_session_sets.session_id
            and sessions.user_id = (select auth.uid())
            and sessions.status = 'active'
        )
      )
      with check (
        (select auth.uid()) = user_id
        and exists (
          select 1
          from public.workout_sessions as sessions
          where sessions.id = workout_session_sets.session_id
            and sessions.user_id = (select auth.uid())
            and sessions.status = 'active'
        )
      );
  end if;
end;
$$;
