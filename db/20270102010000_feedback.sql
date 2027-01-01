-- straits-run (straits-run.thebooleanjulian.dev): bug reports and suggestions from players.
-- Adds one table and changes nothing that is there. Needs 20261225010000_straits_run.sql. Safe to run twice.
-- Run it before the release that sends to it. How to read the table: docs/feedback.md.
-- Nothing says who wrote one: no name, no player, no address. The app can add rows and nothing else, not even read them.

create table if not exists straits_run.feedback (
  id      bigint generated always as identity primary key,
  sent    timestamptz not null default now(),
  kind    text not null check (kind in ('bug', 'idea')),
  message text not null check (char_length(message) between 1 and 2000),
  about   text check (char_length(about) <= 2000),   -- with a bug report, if the player left it ticked: release, vehicle, place and device
  done    boolean not null default false              -- ticked by whoever reads it
);

alter table straits_run.feedback enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'straits_run' and tablename = 'feedback' and policyname = 'app_adds') then
    create policy app_adds on straits_run.feedback for insert to straits_run_app with check (not done);
  end if;
end $$;

revoke all on straits_run.feedback from public;
grant insert (kind, message, about) on straits_run.feedback to straits_run_app;
