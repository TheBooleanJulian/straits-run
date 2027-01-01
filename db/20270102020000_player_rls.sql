-- straits-run: names, times and runs can be changed only by the player they belong to, enforced by the database.
-- Design: docs/plans/2027-01-02-google-signin.md.
-- APPLY ONLY ONCE THE WORKER THAT SETS app.player IS LIVE. The one from before it would have its writes refused.

alter table straits_run.players enable row level security;
alter table straits_run.players force row level security;
alter table straits_run.times enable row level security;
alter table straits_run.times force row level security;
alter table straits_run.runs enable row level security;
alter table straits_run.runs force row level security;

-- Policies add up: one that lets the app's role do anything would undo those below, so every earlier one on these tables goes.
do $$
declare p record;
begin
  for p in select tablename, policyname from pg_policies where schemaname = 'straits_run' and tablename in ('players', 'times', 'runs') loop
    execute format('drop policy %I on straits_run.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- The leaderboard is public: everyone's name and times can be read.
create policy read_all on straits_run.players for select to straits_run_app using (true);
create policy read_all on straits_run.times for select to straits_run_app using (true);

create policy own_insert on straits_run.players for insert to straits_run_app with check (id = current_setting('app.player', true));
create policy own_update on straits_run.players for update to straits_run_app using (id = current_setting('app.player', true)) with check (id = current_setting('app.player', true));
create policy own_delete on straits_run.players for delete to straits_run_app using (id = current_setting('app.player', true));

create policy own_insert on straits_run.times for insert to straits_run_app with check (player = current_setting('app.player', true));
create policy own_update on straits_run.times for update to straits_run_app using (player = current_setting('app.player', true)) with check (player = current_setting('app.player', true));
create policy own_delete on straits_run.times for delete to straits_run_app using (player = current_setting('app.player', true));

create policy own_run on straits_run.runs for all to straits_run_app using (player = current_setting('app.player', true)) with check (player = current_setting('app.player', true));

-- The way back, if an older Worker has to go live again (the game's code alone then keeps players apart, as before):
--   create policy app_all on straits_run.players for all to straits_run_app using (true) with check (true);
--   create policy app_all on straits_run.times   for all to straits_run_app using (true) with check (true);
--   create policy app_all on straits_run.runs    for all to straits_run_app using (true) with check (true);
