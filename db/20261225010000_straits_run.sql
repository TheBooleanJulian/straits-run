-- straits-run (straits-run.thebooleanjulian.dev): chosen player names and best race times.
-- Source of truth for the SQL: straits-run/db. App role: straits_run_app (password via scripts/provision.mjs).
-- A player is the SHA-256 of a random key kept in their browser, and a name they chose. No emails, no IPs.
-- A player can delete everything about themselves, so the app may delete.

create schema if not exists straits_run;

create table if not exists straits_run.players (
  id    text primary key check (id ~ '^[0-9a-f]{64}$'),
  name  text not null check (char_length(name) between 2 and 16),
  since timestamptz not null default now()
);

-- Each player's best time on each race.
create table if not exists straits_run.times (
  course text not null,
  player text not null references straits_run.players (id) on delete cascade,
  ms     integer not null check (ms > 0),
  ride   text not null,                       -- the vehicle, see src/vehicle/garage.ts
  at     timestamptz not null default now(),
  primary key (course, player)
);
create index if not exists times_by_course on straits_run.times (course, ms, at);
create index if not exists times_by_player on straits_run.times (player);

-- Races under way. One per player; used up when the time is posted.
create table if not exists straits_run.runs (
  player  text primary key references straits_run.players (id) on delete cascade,
  id      uuid not null default gen_random_uuid(),
  course  text not null,
  started timestamptz not null default now()
);

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'straits_run_app') then
    create role straits_run_app nologin;
  end if;
end $$;

revoke all on schema straits_run from public;
grant usage on schema straits_run to straits_run_app;
grant select, insert, update, delete on straits_run.players, straits_run.times, straits_run.runs to straits_run_app;
