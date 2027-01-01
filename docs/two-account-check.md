# Two-account check on the live game

About ten minutes, by hand, on https://straits-run.thebooleanjulian.dev. Do part 1 after running `db/20270102033000_player_rls.sql`, and part 2 once signing in with Google is switched on. Every step uses test names of your own; no other player's data is touched.

If a step goes differently, stop and note which one. To undo the database rules, see "To go back" in [the plan](plans/2026-01-02-player-rls.md).

## Part 1: two guests

1. In Supabase's SQL editor, run this. It only reads. Expect 8 rows, none called `app_full_access`, and `on` true in every row.

   ```sql
   select p.tablename, p.policyname, p.cmd, c.relrowsecurity as "on"
   from pg_policies p join pg_class c on c.oid = format('%I.%I', p.schemaname, p.tablename)::regclass
   where p.schemaname = 'straits_run' and p.tablename in ('players', 'times', 'runs') order by 1, 2;
   ```

2. Open the game in a normal window (A) and a private one (B). Name them `Check A` and `Check B`.
3. Finish the same race in both. Each window's leaderboard shows both times, and marks its own as you.
4. Rename A to `Check A2`. After a reload, both windows show the new name for A and the old one for B.
5. In A, open Leaderboards and press Delete my times, twice. A is gone from both windows; B's name and time are still there.
6. In B, finish another race. It is saved. Then delete B's name and times too.

## Part 2: two Google accounts

1. In Supabase's SQL editor, run this. It only reads. Expect one row: `own_account`, `ALL`, `{straits_run_app}`, true.

   ```sql
   select p.policyname, p.cmd, p.roles, c.relrowsecurity as "on"
   from pg_policies p join pg_class c on c.oid = 'straits_run.accounts'::regclass
   where p.schemaname = 'straits_run' and p.tablename = 'accounts';
   ```

2. Sign in with one Google account in the normal window (A) and another in the private window (B). Name them `Check A` and `Check B`, drive a different distance in each, and finish the same race in both.
3. Reload both. Each shows only its own name, distance, bottles and vehicle.
4. In B's window, sign out. The game is as new there: a guest, no distance, no bottles. Sign in there with A's account: A's progress appears and nothing of B's.
5. In the normal window, press Sign out everywhere. Reload the private window: it is signed out too.
6. Sign in with A again and delete the account. Sign in with B: its name, time and progress are all still there, and A is gone from the leaderboard.
7. Delete B's account as well.
