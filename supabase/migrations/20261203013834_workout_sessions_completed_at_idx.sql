create index if not exists workout_sessions_user_completed_at_idx
  on public.workout_sessions (user_id, completed_at desc)
  where status = 'completed';
