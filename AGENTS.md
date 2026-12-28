# Straits Run: rules for agents

The rules shared by every TheBooleanJulian repository are in [`AGENTS.md` in thebooleanjulian-brand](https://github.com/TheBooleanJulian/thebooleanjulian-brand/blob/main/AGENTS.md). Read them first. This file adds what is particular to this game.

- **Progress diary.** Julian keeps the pictures of the game as a diary. Save every render and screenshot you take to check a change, failed ones included, and add them on the same branch before its release: `npm run diary -- --note "What they show" <pictures>`. Use the version being released (`--release` for another one). After a release, add the picture of the live site with the next change.
- Only pictures of the game itself go in. The repository is public: no browser windows, terminals, reference photos or anything personal.
- **Legacy times.** Whenever a remodel changes how a vehicle drives, its old leaderboard times are out of date: label them "(Legacy)". Give the changed vehicle a new ride id, and list the old id in `BEFORE` in `src/vehicle/garage.ts` so its times keep their name with "(Legacy)" and an old choice opens the new vehicle. A change of looks only keeps the id and the times.
