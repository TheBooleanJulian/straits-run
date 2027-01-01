# Sign in with Google

Status: design and build on `feature/google-signin`. Approved by Julian for building; not merged, not switched on.
It follows route B of the shared pattern (`docs/patterns/google-login.md` in thebooleanjulian-brand). Where it differs, this page says so.

## What the player gets

- **Account**, a button on the main menu. Playing without one stays as it is: nobody has to sign in.
- Signed in, their progress follows them to any browser: stats and achievements, best race times, bottles, the tutorial, the vehicle chosen and its paint, and their leaderboard name and times.
- Graphics, sound, keys and steering stay with the device, because they suit the device.
- The first time they sign in, what this browser has is added to the account. The dialog says so before they do it.
- Signing out saves first, then leaves the browser as new, so the next person on a shared computer neither sees nor inherits it.
- **Sign out everywhere** and **Delete account** (everything, at once, for good).

## Sign-in

1. The page asks the server to begin (`POST /api/account/begin`). The answer has the public client id and a random nonce; the same nonce goes into a signed cookie the page cannot read.
2. Only now is Google's own script loaded, and it draws the button. Nobody who leaves the dialog closed has anything sent to Google.
3. Google hands the page an ID token. The page posts it to `POST /api/account`.
4. The server checks the token: RS256 signature against Google's published keys, issuer, audience (our client id), expiry, `email_verified`, and that its nonce is the one in the cookie.
5. The server answers with a session cookie and the account's save.

There is no client secret and no redirect address: this flow needs neither.

**Session cookie:** `__Host-straits-run`, `HttpOnly; Secure; SameSite=Lax; Path=/`. It holds the account id and the time of signing in, signed with HMAC-SHA256 under `SESSION_SECRET`. The `__Host-` name matters here: the other `*.thebooleanjulian.dev` sites count as the same site, and the prefix stops them from setting this cookie.

Different from the pattern: the session lasts 30 days, not 12 to 24 hours, as a game that forgets its players every day would stop saving without their noticing. Because of that it can be taken back: every request looks the account up, and a session from before the last "Sign out everywhere", or for a deleted account, is refused.

## Where the account lives

Schema `straits_run` in the shared Supabase project, reached only by the Worker through Hyperdrive, as the leaderboards are. Supabase Auth is not used: its users are shared by every app in the project, and public sign-ups there must stay off. The schema is not exposed through Supabase's Data API.

One new table, `straits_run.accounts`:

| Column | What |
|---|---|
| `id` | SHA-256 of `google:` and Google's account number (`sub`) |
| `since`, `valid_from` | when it was made; sessions from before `valid_from` no longer count |
| `save`, `rev`, `saved` | the progress as JSON (32 KB at most), how often it has been saved, and when |

Not kept, not logged and not sent to the page: email address, real name, picture, Google's account number. The public name is the one the player chooses, never the one from Google.

**Leaderboards.** A player is a 64-digit id. For a guest it is the hash of the random key in their browser; for someone signed in it is the account id. So the leaderboard tables do not change. On signing in, the guest's times move to the account, the better one counting for each race, and the guest is deleted. The old key then opens nothing.

## Saves on two devices

The page sends its save with the `rev` it last saw. If another device has saved since, the server refuses and returns the newer save. The page then adds what happened here since the last sync to it: distances, counts and bottles are added up, best times take the quicker, achievements and routes are joined, and the vehicle and paint count as changed only if they were changed here. Saves go out after a race, once a minute while there is something new, when the page is hidden, and on signing out.

The numbers come from the player's own browser, as they always have. The server checks their shape and limits, not whether they were earned. They never reach the leaderboards, whose times keep their own checks.

## How one player's data is kept from another's

Three layers, each enough by itself:

1. **No id in any request.** No route takes an account or player id. Who is asking comes only from the signed cookie, or for guests from their key. There is nothing to change in a request to reach someone else.
2. **Every statement names the asker** in its `where`.
3. **Row-level security in the database.** Every request is one transaction that first sets `app.player` to the asker, for that transaction only, so a pooled connection cannot carry it over ([the plan for it](2026-01-02-player-rls.md)). Accounts use the same rule. If a session turns out to be over, the rest of the transaction goes on as the browser's guest, or as nobody. The policies:

| Table | Read | Add, change, delete |
|---|---|---|
| `accounts` | own row only | own row only |
| `runs` | own row only | own row only |
| `players`, `times` | all: this is the public leaderboard | own rows only; a time is deleted only with its player |

With `app.player` not set, the role sees no account and can write nothing.

## Security checks

| Check | How it is met | How it is tested |
|---|---|---|
| Cross-user access, two accounts | the three layers above | Two accounts against the real Worker and a real Postgres: each reads, overwrites and deletes, and the other's data is unchanged. Then straight against the database as the app's role, with no `where` at all |
| No keys in the browser | the page gets the client id (public by design) and nothing else; the session is `HttpOnly` | the built page and the repository are searched for the secret's name and for key shapes; the page cannot read the cookie |
| Server-side checks on every request | each route checks the session itself; writes also need our own page's `Origin` | every route called directly with no cookie, a forged one, a changed one, an expired one, one signed out everywhere, and from another origin |
| Row-level security on | both migrations enable it | the test reads `pg_class` and `pg_policies`, and the same query is given for production |

Also: sign-in is limited to 10 tries a minute for one address; the token and the save have size limits; answers are never cached. Feedback is now sent without cookies, so that it stays anonymous for people who are signed in.

## Switching it on (Julian)

Nothing shows until both values below are set, so the code can go live first. In this order:

1. Release the Worker.
2. Apply `db/20270102033000_player_rls.sql`, if it has not been done yet. **Only after a Worker that sets `app.player` is live** (#276 or this one): an older one would have its leaderboard writes refused. Then do part 1 of [the two-account check](../two-account-check.md).
3. Apply `db/20270102040000_accounts.sql`. It only adds.
4. Google Cloud console, the shared web client: add `https://straits-run.thebooleanjulian.dev` to the authorised JavaScript origins. The consent screen has to be published, or only its test users can sign in.
5. `npx wrangler secret put SESSION_SECRET` (32 random bytes or more, for this game only) and `npx wrangler secret put GOOGLE_CLIENT_ID`. The client id is not a secret; kept this way it stays out of the public repository.
6. Do part 2 of the two-account check.

To switch it off again, delete `GOOGLE_CLIENT_ID`. Saves stay in players' browsers and in the database.

## Limits

- Changing `SESSION_SECRET` signs everyone out. Nothing is lost.
- If a session runs out and someone signs in with another account, anything since the last save of the first account is dropped: it belongs to neither the second person nor the browser.
- Anyone signing in on a shared browser takes along what guests did there. The dialog says this first.
- No parental consent or age check. The game keeps no personal details, but this is worth a thought before promoting sign-in to children.
