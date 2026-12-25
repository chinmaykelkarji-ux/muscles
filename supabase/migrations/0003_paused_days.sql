-- Muscles: when a paused member starts again, the paused days are added
-- to the plan end date. Paused 10 days = plan ends 10 days later.
-- Run once in Supabase > SQL Editor, after 0002_stage2.sql.

create or replace function private.set_paused_on() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.paused and not new.paused then
    new.plan_end := new.plan_end + coalesce(private.today() - old.paused_on, 0);
  end if;

  if not new.paused then
    new.paused_on := null;
  elsif tg_op = 'INSERT' or not old.paused then
    new.paused_on := private.today();
  else
    new.paused_on := old.paused_on;
  end if;
  return new;
end $$;
