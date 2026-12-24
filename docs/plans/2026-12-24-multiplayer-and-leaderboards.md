# Leaderboards and multiplayer

Agreed with Julian on 24 December 2026 ("start implementing persistent multiplayer and global leaderboards"). This is the first stage.

## What already existed
Straits Run was a static site: best times stayed in the browser and there was no server. Wingmates has the pattern to follow: one Cloudflare
Worker that serves the game and `/api/*`, Durable Objects for live rooms, a small object per visitor address that limits attempts, and keys stored only as hashes.

## Stage 1 (this change)
- **Leaderboards:** one per race, best time per player, with the vehicle used. The game posts a time by itself once the player has chosen a name.
- **Drive online:** one shared Singapore that is always open. Players see each other's vehicles, names, lights and dots on the map. Up to 40 in a world; a second world opens when the first is full.
- **A player** is a random key kept in the browser and a name they choose. No email, no password. The server keeps a SHA-256 hash of the key. "Delete my times" removes the name and every time.

## Where the times are kept
Decided by Julian on 25 December 2026: the shared Supabase project, schema `straits_run`, reached through Hyperdrive as Wingmates does. The tables are in
`db/`, with a copy in `thebooleanjulian-db`; all the SQL the game runs is in `server/board.ts`. Until the Worker has its `HYPERDRIVE` binding, the
leaderboards answer "not open yet" and online driving works without them.

To open them: apply the migration and run `provision.mjs` in `thebooleanjulian-db`, then add the printed Hyperdrive id to `wrangler.jsonc`:
`"hyperdrive": [{ "binding": "HYPERDRIVE", "id": "..." }]`.

## Known limits
- The driving happens in the player's browser, so the server cannot prove a time. It refuses times faster than any vehicle here can go, times longer than the
  clock on the server allows, and runs it did not start. A determined cheat can still post a false time.
- Other players are ghosts: vehicles do not collide with them. Traffic is each player's own, so another player may seem to drive through it.
- Names are checked for length, characters and a short list of slurs and swear words. There is no moderation screen.

## Later stages
1. Races against other players, with a shared start.
2. Shared traffic, then collisions.
3. Last place and garage kept on the server.
