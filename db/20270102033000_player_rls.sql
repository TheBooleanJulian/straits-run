-- straits-run: the database checks that a player writes only their own rows. Plan: docs/plans/2026-01-02-player-rls.md.
-- The server sets app.player to the player's id for one transaction (server/board.ts). When it is missing, it is null or
-- empty and equals no id, so nothing can be written.
-- Run the whole file at once, after the server that sets app.player is live: until then the live server's writes would fail.
-- It changes no data and can be run again.

alter table straits_run.players enable row level security;
alter table straits_run.times enable row level security;
alter table straits_run.runs enable row level security;

-- The one broad policy, which let the app do anything to any row.
drop policy if exists app_full_access on straits_run.players;
drop policy if exists app_full_access on straits_run.times;
drop policy if exists app_full_access on straits_run.runs;

-- Names: public by design, since the leaderboard shows them. Deleting one takes its times and run along (foreign keys).
drop policy if exists players_read on straits_run.players;
create policy players_read on straits_run.players for select to straits_run_app using (true);
drop policy if exists players_insert_own on straits_run.players;
create policy players_insert_own on straits_run.players for insert to straits_run_app
  with check (id = current_setting('app.player', true));
drop policy if exists players_update_own on straits_run.players;
create policy players_update_own on straits_run.players for update to straits_run_app
  using (id = current_setting('app.player', true)) with check (id = current_setting('app.player', true));
drop policy if exists players_delete_own on straits_run.players;
create policy players_delete_own on straits_run.players for delete to straits_run_app
  using (id = current_setting('app.player', true));

-- Best times: public by design. No policy for delete: a time goes only with its player.
drop policy if exists times_read on straits_run.times;
create policy times_read on straits_run.times for select to straits_run_app using (true);
drop policy if exists times_insert_own on straits_run.times;
create policy times_insert_own on straits_run.times for insert to straits_run_app
  with check (player = current_setting('app.player', true));
drop policy if exists times_update_own on straits_run.times;
create policy times_update_own on straits_run.times for update to straits_run_app
  using (player = current_setting('app.player', true)) with check (player = current_setting('app.player', true));

-- Races under way: the player's own business, reading included.
drop policy if exists runs_own on straits_run.runs;
create policy runs_own on straits_run.runs for all to straits_run_app
  using (player = current_setting('app.player', true)) with check (player = current_setting('app.player', true));

-- Policies add up, so one broad policy left behind would undo the rest without a sign. Stop, and undo all of this, if so.
do $$
declare extra text;
begin
  select string_agg(tablename || '.' || policyname, ', ') into extra from pg_policies
    where schemaname = 'straits_run' and tablename in ('players', 'times', 'runs')
      and policyname not in ('players_read', 'players_insert_own', 'players_update_own', 'players_delete_own',
                             'times_read', 'times_insert_own', 'times_update_own', 'runs_own');
  if extra is not null then raise exception 'Other policies are still there: %', extra; end if;
  if exists (select 1 from pg_roles where rolname = 'straits_run_app' and (rolsuper or rolbypassrls)) then
    raise exception 'straits_run_app can bypass row-level security';
  end if;
  if exists (select 1 from pg_tables where schemaname = 'straits_run' and tablename in ('players', 'times', 'runs') and tableowner = 'straits_run_app') then
    raise exception 'straits_run_app owns a table, so its policies would not apply';
  end if;
end $$;
