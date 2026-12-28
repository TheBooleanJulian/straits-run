# Where the drivetrain figures come from

The figures in `src/vehicle/variants.ts` start from `singapore-vehicle-fleet-reference.xlsx`, which marks many engine details "(verify)". **Most of them have not been checked against a source.** Treat them as good estimates.

## Corrected on 28 December 2026

Compared with the engine lists on English Wikipedia, or changed because the workbook's entry did not fit the model.

| Model id | Change | Status |
|---|---|---|
| `aldis-own`, `aldis-18h` | 1ZR-FAE 1.6 and 2ZR-FXE 1.8 hybrid are both listed for this Corolla ([source](https://en.wikipedia.org/wiki/Toyota_Corolla_(E210))) | Engines confirmed |
| `sienda-15h` | 1NZ-FXE four-cylinder hybrid, 74 kW, not the newer three-cylinder one | Corrected |
| `harryer-20` | M20A-FKS without a turbo, not the workbook's 8AR-FTS | Corrected |
| `jass-15`, `fread-15` | L15B engine; `fread-15` is 96 kW | Corrected |
| `starya-35` | Top speed 210 km/h | Corrected |
| `a22-105d` | D20 10.5-litre engine, 235 kW | Corrected |
| `b9dl-94d` | D9B 9.4-litre engine, not the workbook's D8K | Believed right, no source found |

## Not checked

- Every other engine code, power figure and top speed.
- All kerb weights.
- Weights of lorries and buses are a part load, and motorcycles include a 75 kg rider. Both are our choice.
- `aldis-own` keeps the game's own figures (`TUNER` in the world package), which are livelier than the real car's.

Exhaust length and tone of each voice are made up, so that engines of one size can be told apart.
