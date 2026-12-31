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

## Added on 29 December 2026

Engines follow the workbook; power, and the range each weight is taken from, are from English Wikipedia. Top speeds are estimates.

| Vehicle id | Figures | Source |
|---|---|---|
| `pryus-20h` | M20A-FXS 2.0 hybrid, 144 kW together; 1,350 to 1,480 kg | [Toyota Prius](https://en.wikipedia.org/wiki/Toyota_Prius) |
| `kamry-25`, `kamry-25h` | A25A-FKS, 151.5 to 154 kW; A25A-FXS, whose engine alone makes 131 kW (160 kW together is not from this page); 1,480 to 1,660 kg | [Toyota Camry (XV70)](https://en.wikipedia.org/wiki/Toyota_Camry_(XV70)) |
| `vyos-15` | 2NR-FE, as sold in Singapore; 1,075 to 1,145 kg. 79 kW is not from this page | [Toyota Vios](https://en.wikipedia.org/wiki/Toyota_Vios) |

The bodies come from the reference sheets, which for some cars show another generation than the workbook: the Cyvic (2014 body, later 1.5 turbo engine), Kamry (2024 body), Sienda (2022 body) and Vyos (2018 body). The Wysh is not in the workbook and keeps its 1.8.

### Models met only as taxis

| Vehicle id | Figures | Source |
|---|---|---|
| `taxi-ioneq-16h` | Kappa 1.6 hybrid; 1,359 to 1,469 kg. 104 kW together is an estimate | [Hyundai Ioniq](https://en.wikipedia.org/wiki/Hyundai_Ioniq) |
| `taxi-esix-ev` | 75 kW, 2,020 kg, 140 km/h | [BYD e6](https://en.wikipedia.org/wiki/BYD_e6) |
| `taxi-latytude-20` | 2.0 petrol, 140 PS, about 195 km/h; from 1,602 kg | [Renault Latitude](https://en.wikipedia.org/wiki/Renault_Latitude) |
| `taxi-ng5-ev` | 154 hp, 185 km/h. The weight is an estimate | [Roewe i5](https://en.wikipedia.org/wiki/Roewe_i5) |
| `taxi-eklass-21d`, `taxi-vyano-21d`, `taxi-vellfyre-25h` | All figures are estimates | None checked |

### Everyday vehicles added in 0.42.0

Engines of `aldis170`, `cyvicfe`, `cyvicfc`, `vesel2`, `krv`, `hyace` and `hyace300` follow the workbook, which marks most of them "(verify)". The workbook has no row for the 2014 `cyvic` (1.6 petrol) and none for the first `vesel`'s hybrid. Power, weight and top speed of all of them are estimates from memory: none was checked against a source.

### Service vehicles and electric buses added in 0.47.0

The reference sheets in `vehicle-sheets` give some figures; the workbook has rows for the two motorcycles, the four buses and the fire service vehicles, but no power, weight or top speed. **Everything not named in the middle column is an estimate from memory**, and none of it was checked against a source.

| Vehicle id | From the workbook or the sheet | Estimated |
|---|---|---|
| `r1250-police-125` | 1,254 cc boxer twin "(verify)", 100 kW | 400 kg with rider and police kit; 200 km/h |
| `f800-police-08` | 798 cc parallel twin "(verify)", 63 kW | 320 kg with rider and police kit; 190 km/h |
| `redscorpyon-04` | Piaggio MP3 400 | 399 cc, 25 kW, 370 kg with rider and kit, 140 km/h; it has the voice of a 300 cc scooter |
| `redrhyno-20d` | Built on a Ford Ranger (sheet only; the workbook says "Not published") | The Ranger's 2.0 diesel, 154 kW; 3,200 kg; 160 km/h |
| `pump-ladder-93d` | Scania pump ladder (sheet only; the workbook says "Not published") | 9.3-litre five-cylinder, 235 kW; 15,000 kg; 100 km/h |
| `cpl60-127d` | Scania chassis (sheet only; the workbook says "Not published") | 12.7-litre engine, 302 kW; 24,000 kg; 90 km/h |
| `fivetonner-69d` | MAN TGM 6.9-litre, 240 to 290 hp, four driven wheels | 206 kW; 11,000 kg part loaded; 90 km/h |
| `f55-ambulance-67d` | Ford F-550 6.7-litre V8 diesel, 8,845 to 9,979 kg at most | 246 kW; 7,500 kg; 100 km/h; it has the voice of a 6.9-litre six |
| `k9-ev` | Electric, with a permanent-magnet motor and an LFP battery | 180 kW; 15,000 kg; 90 km/h |
| `lm312-ev` | Electric "(verify)" | 180 kW; 12,000 kg; 80 km/h |
| `c6-ev` | Electric "(verify)" | 150 kW; 10,000 kg; 80 km/h |

`b12-ev` keeps its figures, id and times: only its looks changed. The spawn weights of `c6` (0.004), `lm312` and `k9` (0.02 each) are the workbook's units acquired (4, 20 and 20) divided by a thousand, as for the other public buses.

## Not checked

- Every other engine code, power figure and top speed.
- All kerb weights.
- Weights of lorries and buses are a part load, and motorcycles include a 75 kg rider. Both are our choice.
- `aldis-own` keeps the game's own figures (`TUNER` in the world package), which are livelier than the real car's.

Exhaust length and tone of each voice are made up, so that engines of one size can be told apart.
