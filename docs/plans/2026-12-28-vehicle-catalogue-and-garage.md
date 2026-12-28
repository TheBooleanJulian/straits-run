# Vehicles by powertrain, and a new garage

Agreed with Julian on 28 December 2026: existing bodies first, new ones after; real performance figures with new leaderboard entries.

1. **Catalogue** (0.33.0): each powertrain of a model is a vehicle, `src/vehicle/variants.ts`. Old ids such as `cyvic` open the first powertrain; their times say "(before 0.33)".
2. **Sounds** (0.33.0): a voice per engine and motor, `audio/engines.ts` in the world package.
3. **Garage menus** (0.33.0): make, model and powertrain, colour, upgrades. Upgrades are shown with prices but not sold until the game applies their effects.
4. **Garage room** (0.33.0): a workshop with a turntable, `src/game/showroom.ts`.
5. **Low-poly Aldis with a loose bonnet and boot**: in the world package's `CarModel`, from `models/aldis`. The Aldis only at first.
6. **Missing bodies**: about 73 of the 99 cars named in the workbook have no body yet. Mixed rows and trains are left out.

Tests changed because the brief changed: the name of `aldis-own`; motorcycles may top out at 28 m/s (was 34), as a real 125 cc one does; an electric saloon must reach 1.15 times the speed of a turbo petrol one after 1.5 s (was 1.35 against the old made-up figures).
