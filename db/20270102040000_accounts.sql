-- straits-run: accounts for players who sign in with Google, each with their saved progress.
-- Design: docs/plans/2027-01-02-google-signin.md. Only adds; the Worker from before it is not affected.
-- id is the SHA-256 of 'google:' and Google's account number. No email, name or picture is kept.

create table if not exists straits_run.accounts (
  id         text primary key check (id ~ '^[0-9a-f]{64}$'),
  since      timestamptz not null default now(),
  valid_from timestamptz not null default now(),   -- sessions from before this no longer count
  save       jsonb check (save is null or (jsonb_typeof(save) = 'object' and octet_length(save::text) <= 32768)),
  rev        integer not null default 0,            -- goes up by one with every save
  saved      timestamptz
);

grant select, insert, update, delete on straits_run.accounts to straits_run_app;

-- An account is seen and changed only by its own player. The Worker says who is asking at the start of every transaction:
-- set_config('app.player', <id>, true). Without that, current_setting gives null or '', and no row matches.
alter table straits_run.accounts enable row level security;
alter table straits_run.accounts force row level security;
drop policy if exists own_account on straits_run.accounts;
create policy own_account on straits_run.accounts for all to straits_run_app
  using (id = current_setting('app.player', true))
  with check (id = current_setting('app.player', true));
