# Pending

## Needs Julian

- [ ] **Drive it on a real mid-range phone.** Run `npm run dev:phone`, then open the "Network" address it prints on a phone
      on the same Wi-Fi. Check that steering feels right and it stays smooth for 10 minutes. Step 1 isn't finished until this passes.
- [x] Handling on desktop: Julian approved the balance between arcade and simulation on 2026-12-22. Don't retune without asking.

- [ ] Listen to the sound on speakers and headphones: engine note, skid and wind levels were set by measurement, not by ear.

- [ ] Say whether traffic feels too busy or too empty (56 vehicles within about 850 m on Normal, 24 on Light).

## Next for the code

- [ ] Extract the shared folders into a versioned package once handling and phone results are settled.
- [ ] Map accuracy: ramps, lane counts, heights, tunnel position and signs are invented. Decide on a source for real ones.
- [ ] Traffic: indicators, and going round a stopped car more cleverly.
- [ ] Import the major Sengkang roads for Shin Sekai (step 2 of its plan).
- [ ] Real flyover heights and more ramps along the TPE; races. The coded car model could later be replaced by a proper asset.
