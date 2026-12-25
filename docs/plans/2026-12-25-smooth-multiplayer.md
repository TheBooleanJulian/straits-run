# Multiplayer that feels like one road (0.31.0)

Asked for by Julian after a playtest on several devices: cars that touch, the same traffic for everyone, online by default, no rubber banding.

## What existed
A world of up to 40 players in one Durable Object (`server/world.ts`): it passed on positions every 125 ms, and the game drew the others 260 ms in the past. Every page ran its own traffic. Players passed through each other.

## Decisions
- **Traffic is shared out, not run on the server.** The road physics and drivers need the whole map and a physics engine at 120 steps a second, which a Durable Object is neither meant for nor priced for. Instead each vehicle is run by the page of the player nearest to it, which tells the others. This also covers versus, and does not depend on the host's connection.
- **Handing over.** A vehicle goes to another player once they are clearly nearer; at once when its player pauses; and after three seconds without news. Each change of hands counts up a number, and the higher number wins; at a tie, the lower player.
- **Touching a vehicle makes it yours**, so a crash happens where it is felt.
- **One clock.** Pages work out the server's clock from the quickest of a few round trips. Every report says when it was true, and is carried forward to now along a curve. Corrections are eased in.
- **Players touch.** Each page moves the others' bodies towards where they should be, with limited force. Someone who is paused or muted, or who appears on top of you, can be driven through until clear.
- **One version.** Vehicles are described by road numbers and model numbers, so everyone in a world must have the same release. The server turns older pages away with a note to reload.
- **Guests.** Drive goes online at once, as "Guest 1234". A name is only stored when the player chooses one.
- **The host's weather, time and traffic** count for everyone in a versus race.
- **Fewer messages.** One a second when nobody is near, ten when someone is.

## Not done
The server does not check that a page drives fairly or runs its traffic honestly. Dents on traffic are seen only by whoever made them. Rivals run by the computer are seen only by the player racing them.
