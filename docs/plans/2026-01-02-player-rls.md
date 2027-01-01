# The database checks each player's own rows

Written 2 January 2027, before the code. Approved by Julian as "option 1": the server sets the player's id on each database
transaction, and row-level security checks it. This is for release gate 2 (per-user data).

## Before

Row-level security is on in production for `straits_run.players`, `times` and `runs`, with one policy, `app_full_access`, that lets
`straits_run_app` do anything to any row. Only the `where` clauses in `server/board.ts` keep players apart.

## The rules

The "current player" is `current_setting('app.player', true)`: the SHA-256 of the player's key, worked out by the server.

| Table | Read | Insert | Update | Delete |
|---|---|---|---|---|
| `players` | everyone | own row | own row | own row |
| `times` | everyone | own row | own row | nobody (goes with the player) |
| `runs` | own row | own row | own row | own row |

- **Names and best times are public by design.** They are the leaderboard, which anyone can read without a key. "Everyone" means every
  request the game's server makes; the schema is not exposed through Supabase's Data API, and the server never sends ids out.
- **No id, no writing.** A missing setting is null, or an empty string on a connection that has had one before. Neither equals any
  player's id (64 hex digits, checked by the table), so nothing matches.
- **Delete on `players` was not in the brief.** "Delete my name and times" (`DELETE /api/me`) needs it; without it the request would
  say OK and delete nothing. Times and runs go by the foreign key's cascade, which Postgres runs outside row-level security.

## The server

- `withDb` opens one transaction per request. With a player it first runs `select set_config('app.player', $1, true)`; without one it
  sets nothing. Every query is inside that transaction, and `Times` accepts only a transaction, so the type check catches a query outside one.
- The `where player = ...` clauses stay. The policies are a second lock, not a replacement.
- **Pool reuse.** `true` makes the setting local to the transaction: Postgres drops it at commit and at rollback. Hyperdrive pools per
  transaction, so a connection is never shared in the middle of one, and it resets connections when they go back
  ([Cloudflare](https://developers.cloudflare.com/hyperdrive/concepts/connection-pooling/)).
- A refused time (`too-fast`, `clock`) still commits, so the run is still used up. If the database fails halfway, everything is undone,
  including the use of the run.

## The migration

`db/20270102033000_player_rls.sql`, a new file; the first migration is not edited. It changes no data. It drops `app_full_access`, adds the
eight policies, and then **stops with an error** if any other policy is on the three tables or the app's role can bypass
row-level security. Policies add up, so one forgotten broad policy would undo all of this without a sign.

**Order matters.** The new server works under the old policy, but the server live today sets no id, so under the new policies its writes
fail (names, runs and times; the boards still read). Without a gap in service:

1. Release the new server.
2. Run the migration in Supabase.
3. Do the two-account check.

Running the migration first is safe for the data, but closes writing until the new server is live.

To go back: drop the eight policies and create `app_full_access` again (`for all to straits_run_app using (true) with check (true)`).

## Expected results

Fixed before the code. Real Postgres, connected as `straits_run_app`. A and B each have a name, one time and one run.
"Refused" is Postgres error 42501.

| # | Test | Expected |
|---|---|---|
| 1 | Policies on the three tables | exactly 8: `players` 4, `times` 3, `runs` 1; row-level security on for 3 of 3; 0 called `app_full_access` |
| 2 | A writes its own name, run and time through the server's code | name 1 row, run 1 row, time 1 row, place 1 |
| 3 | A, in plain SQL with no `where` on the player, against B's rows | update `players`, `times`, `runs`: 0 rows of B each; delete `players`, `times`, `runs`: 0 each; B's runs seen: 0; insert as B in each table: 3 refused; upsert over B's name: refused; handing A's own time to B: refused. B's name, time and run unchanged |
| 4 | No id, and again with an empty id | insert in each table: 3 refused; update and delete in each table: 0 rows; runs seen: 0 |
| 5 | The board with no id | both players, total 2, `you` null; the server's own writes with no id refused |
| 6 | One connection used again after A's commit, and after A's rollback | same connection; setting empty both times; a write as A refused both times |
| 7 | A deletes itself | A: 0 names, 0 times, 0 runs; B: 1, 1, 1 |

Seven tests, so:

- `npm test` without a database: 460 tests, 448 pass, 12 skipped, 0 fail (before: 453, 448, 5, 0).
- `npm test` with a database: 460 tests, 460 pass, 0 skipped, 0 fail.
- The leaderboard's 5 older database tests keep every expectation. Only their set-up changes, since one connection may no longer write everyone's rows.
- With the old broad policy instead: the 5 older tests pass (so the server can go first), and tests 1, 3, 4, 5 and 6 fail (so they do test the policies).

**Afterwards:** `dev` gained 6 tests (2 needing a database) and the feedback table while this was built, so the merged totals are 466: 452 pass and
14 skipped without a database, 466 pass with one. Nothing above was changed. Feedback is anonymous, so its transaction sets no player; its table and policy are not touched here.

## Two-account check (Julian, after the migration)

The full list, with sign-in, is in [two-account-check.md](../two-account-check.md).

1. Open the game in a normal window and in a private one, and name them A and B.
2. Finish the same race in both. Both times appear on both boards, and "you" is a different row in each.
3. Rename A. Only A's name changes, in both windows.
4. In A, delete the name and times. A leaves both boards; B's name and time stay.
5. In B, start and finish another race. It is accepted.
