drop policy if exists reaction_observations_owner
  on public.reaction_observations;

create policy reaction_observations_owner
  on public.reaction_observations
  for all to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      food_log_id is null
      or exists (
        select 1
        from public.logs as food_log
        where food_log.id = food_log_id
          and food_log.user_id = auth.uid()
      )
    )
    and (
      drink_id is null
      or exists (
        select 1
        from public.drinks as drink
        where drink.id = drink_id
          and drink.user_id = auth.uid()
      )
    )
  );
