# Vehicles

Where the vehicle models stand, as of version 0.16.0 (24 December 2026). Models are in `src/traffic/designs.ts`, their bodies in
`src/traffic/bodies.ts` and `riders.ts`, rounded shapes in `round.ts`, the player's car in `src/vehicle/model.ts` and horns in `src/audio/horns.ts`.

All 84 traffic models and the player's Aldis are in the game. They are unbranded and carry made-up names. Bodies stay as they are: they are
not shaped closer to real cars, and real taxi or bus liveries are not copied. The names need a trademark check before any commercial release.

![Motorcycles close up](vehicles-bikes.jpg)

![Cars and a van close up](vehicles-cars.jpg)

![Heavy vehicles close up](vehicles-heavy.jpg)

![Buses with their service numbers](vehicles-buses.jpg)

Public buses show a real service that uses the road they are on, and a double-decker only appears on services that may have one (`src/traffic/services.ts`; the data comes from `tools/build-buses.ts`). About one van or box lorry in three
carries "Your ad here. Contact TheBooleanJulian". Tow trucks and fire engines are drawn from the trade, not from any one service. The ambulance is the Sprynter van, as real ones here are, with markings of our own: green and yellow squares and a green cross, no service's name or colours.

## Race rivals

![A race rival with its wing, stripes, number and underglow](rivals.jpg)

Five of the saloons race, each with a wing, splitter, skirts, flared arches, diffuser, stripes, a number and underglow (`src/traffic/rivals.ts`).
The liveries are our own. Dents bend the kit along with the body. Ordinary traffic never gets these parts.

## What works on each type

| Type | Models | Dents | Bumpers come off | Number plates | Weakest part |
|---|---|---|---|---|---|
| Player's Aldis | 1 | Yes | Yes | Yes | Flat black shapes for the lower intakes |
| Saloons and hatchbacks | 10 | Yes | Yes | Yes | Headlamps look plain white by day |
| SUVs | 10 | Yes | Yes | Yes | Headlamps look plain white by day |
| MPVs | 10 | Yes | Yes | Yes | Plain sides |
| Vans and pick-ups | 10 | Yes | Yes | Yes | Plain sides |
| Lorries and prime movers | 19 | Yes | No | Yes | Cabs share one plain shape |
| Buses and coaches | 12 | Yes | No | Yes | Nobody aboard |
| Motorcycles | 9 | No | No | Yes | No leaning into bends |
| Bicycles and mobility devices | 6 | No | No | None | Cyclists' legs turn the pedals (`src/traffic/pedals.ts`) |

Turning wheels work on everything. Medium draws the nearest 6 vehicles in close-up detail, High 12 and Ultra 20; Low draws none.

## What comes next

1. Clear headlamp covers, so the parts inside show by day
2. Riders that lean into bends, and cyclists who pedal
3. Rounder lorry cabs, and people on the buses
4. A choice of paint, and a cab of its own for each sort of vehicle (all borrow the Aldis's dashboard for now)

## Every model

Share is how often a model turns up within its type. It is our own estimate, not a statistic. Horn gives the notes in Hz; each make has its
own horn, voiced by us and not copied from a real one.

### Saloons and hatchbacks

| Model | Kind | Power | Length (m) | Share | Horn |
|---|---|---|---|---|---|
| Doyoda Aldis | Saloon | Hybrid | 4.63 | 17% | 415 + 498 |
| Merzedes-Bens C-Klass | Saloon | Petrol | 4.69 | 12% | 349 + 436 |
| Honta Cyvic | Saloon | Petrol | 4.68 | 11% | 452 + 565 |
| Doyoda Pryus | Saloon | Hybrid | 4.54 | 11% | 415 + 498 |
| Mazta 3 | Saloon | Petrol | 4.46 | 11% | 427 + 571 |
| BWM Dreier | Saloon | Petrol | 4.71 | 9% | 332 + 398 |
| Hyunday Avanti | Saloon | Petrol | 4.67 | 9% | 403 + 479 |
| Honta Jass | Hatchback | Petrol | 4.00 | 8% | 452 + 565 |
| Tezla Modal 3 | Saloon | Electric | 4.72 | 7% | 369 + 465 + 554 |
| BYT Dolfyn | Hatchback | Electric | 4.29 | 5% | 469 + 626 |

### SUVs

| Model | Kind | Power | Length (m) | Share | Horn |
|---|---|---|---|---|---|
| Honta Vesel | SUV | Hybrid | 4.33 | 17% | 452 + 565 |
| Doyoda Coruller Kross | SUV | Hybrid | 4.46 | 11% | 415 + 498 |
| Doyoda Harryer | SUV | Hybrid | 4.74 | 11% | 415 + 498 |
| BYT Otto 3 | SUV | Electric | 4.46 | 10% | 469 + 626 |
| Tezla Modal Y | SUV | Electric | 4.79 | 9% | 369 + 465 + 554 |
| Mazta KX-5 | SUV | Petrol | 4.55 | 9% | 427 + 571 |
| BWM Ex1 | SUV | Petrol | 4.50 | 9% | 332 + 398 |
| Merzedes-Bens GLZ | SUV | Petrol | 4.72 | 9% | 349 + 436 |
| BYT Zealion 7 | SUV | Electric | 4.83 | 8% | 469 + 626 |
| Hyunday Konna | SUV | Hybrid | 4.38 | 8% | 403 + 479 |

### MPVs

| Model | Kind | Power | Length (m) | Share | Horn |
|---|---|---|---|---|---|
| Doyoda Sienda | MPV | Hybrid | 4.26 | 18% | 415 + 498 |
| Honta Fread | MPV | Hybrid | 4.26 | 14% | 452 + 565 |
| Doyoda Alfard | MPV | Petrol | 4.95 | 12% | 415 + 498 |
| Doyoda Wysh | MPV | Petrol | 4.59 | 11% | 415 + 498 |
| BYT M-Six | MPV | Electric | 4.71 | 9% | 469 + 626 |
| Doyoda Nowa | MPV | Petrol | 4.70 | 8% | 415 + 498 |
| Nisson Sirena | MPV | Hybrid | 4.69 | 8% | 390 + 492 |
| Honta Odissy | MPV | Hybrid | 4.84 | 8% | 452 + 565 |
| Hyunday Starya | MPV | Diesel | 5.25 | 7% | 403 + 479 |
| Kya Karnival | MPV | Diesel | 5.16 | 5% | 436 + 519 |

### Vans and pick-ups

| Model | Kind | Power | Length (m) | Share | Horn |
|---|---|---|---|---|---|
| Doyoda Hyace | Van | Diesel | 4.70 | 26% | 415 + 498 |
| Nisson Urban 350 | Van | Diesel | 4.70 | 22% | 390 + 492 |
| Nisson NV202 | Van | Petrol | 4.40 | 18% | 390 + 492 |
| Doyoda Taunace | Van | Petrol | 4.07 | 13% | 415 + 498 |
| Merzedes-Bens Sprynter | Van | Diesel | 5.93 | 7% | 349 + 436 |
| Merzedes-Bens Sprynter Ambulance | Ambulance, same van | Diesel | 5.93 | 1% | 349 + 436 |
| Maksus eDelyver 3 | Van | Electric | 4.55 | 7% | 486 + 583 |
| Doyoda Hylux | Pick-up | Diesel | 5.33 | 2% | 415 + 498 |
| Izuzu D-Maks | Pick-up | Diesel | 5.26 | 2% | 382 + 458 |
| Mitsubashi Tryton | Pick-up | Diesel | 5.32 | 1% | 415 + 523 |
| Fourd Rangr | Pick-up | Diesel | 5.37 | 1% | 357 + 476 |

### Lorries and prime movers

| Model | Kind | Power | Length (m) | Share | Horn |
|---|---|---|---|---|---|
| Izuzu Elv | Box body | Diesel | 6.90 | 11% | 214 + 257 |
| Hyno Dutroh | Flatbed | Diesel | 6.60 | 10% | 233 + 294 |
| Fuzo Kanter | Canvas top | Diesel | 6.70 | 10% | 252 + 302 |
| Hyno Heavy Tipper | Heavy tipper | Diesel | 8.60 | 8% | 233 + 294 |
| Izuzu Forwerd | Box body | Diesel | 9.50 | 7% | 214 + 257 |
| Skania G-Serie | Prime mover, 40 ft container | Diesel | 6.10 | 6% | 177 + 223 + 266 |
| Doyoda Dyner | Flatbed | Diesel | 5.90 | 6% | 233 + 280 |
| Hyno Rangar | Crane | Diesel | 9.00 | 6% | 233 + 294 |
| Skania Site Tipper | Heavy tipper | Diesel | 8.00 | 6% | 177 + 223 + 266 |
| Fuzo Fyter | Tipper | Diesel | 8.00 | 5% | 252 + 302 |
| Volvoe FN | Prime mover, 20 ft container | Diesel | 6.10 | 5% | 191 + 255 |
| Izuzu Gyga | Concrete mixer | Diesel | 8.40 | 4% | 214 + 257 |
| Izuzu Refuse Truck | Refuse compactor | Diesel | 9.00 | 4% | 214 + 257 |
| Volvoe Fuel Tanker | Fuel tanker | Diesel | 9.40 | 3% | 191 + 255 |
| Mitsubashi Stake Truck | Slatted sides | Diesel | 6.80 | 3% | 233 + 294 |
| Izuzu Recovery Truck | Recovery flatbed | Diesel | 7.60 | 3% | 214 + 257 |
| Hyno Lift Truck | Work platform | Diesel | 7.20 | 2% | 233 + 294 |
| MAAN Fire Engine | Fire engine | Diesel | 8.20 | 1% | 205 + 244 + 308 |

### Buses and coaches

| Model | Kind | Power | Length (m) | Share | Horn |
|---|---|---|---|---|---|
| Volvoe B9DL | Double-decker | Diesel | 12.00 | 17% | 191 + 255 |
| Merzedes-Bens Zitaro | Single-decker | Diesel | 11.95 | 13% | 196 + 245 |
| Skania K232UB | Single-decker | Diesel | 12.00 | 12% | 177 + 223 + 266 |
| MAAN A-22 | Single-decker | Diesel | 12.00 | 10% | 205 + 244 + 308 |
| Yootong ZK6122 | Coach | Diesel | 12.00 | 10% | 280 + 336 |
| Doyoda Koaster | Minibus | Diesel | 6.99 | 9% | 233 + 280 |
| Nisson School Minibus | School minibus | Diesel | 7.10 | 8% | 219 + 276 |
| Izuzu School Excursion Bus | School excursion bus | Diesel | 11.40 | 8% | 214 + 257 |
| MAAN A-95 | Double-decker | Diesel | 12.00 | 7% | 205 + 244 + 308 |
| BYT B12 | Single-decker | Electric | 12.00 | 3% | 263 + 351 |
| Alexandre Denis Envyro 500 | Double-decker | Diesel | 12.10 | 3% | 266 + 355 |
| Volvoe B5HL | Single-decker | Hybrid | 12.00 | 2% | 191 + 255 |

### Motorcycles

| Model | Kind | Power | Length (m) | Share | Horn |
|---|---|---|---|---|---|
| Honta CB-Fore 400 | Naked | Petrol | 2.08 | 18% | 610 |
| Yamahar Y-15ZX | Underbone | Petrol | 1.94 | 16% | 560 |
| Yamahar N-Maks 155 | Scooter | Petrol | 1.94 | 13% | 560 |
| Honta Wayve 125 | Underbone | Petrol | 1.92 | 11% | 610 |
| Honta RS-150X | Underbone | Petrol | 1.98 | 11% | 610 |
| Honta AVD-160 | Scooter | Petrol | 1.95 | 11% | 610 |
| Yamahar X-Maks 300 | Scooter | Petrol | 2.19 | 8% | 560 |
| Kawasaky Ninya 400 | Sport | Petrol | 1.99 | 8% | 504 |
| BWM R-1250 GZ | Adventure | Petrol | 2.21 | 5% | 448 |

### Bicycles

| Model | Kind | Power | Length (m) | Share | Horn |
|---|---|---|---|---|---|
| Road bike | Bicycle | Pedal or none | 1.72 | 45% | None |
| Folding bike | Bicycle | Pedal or none | 1.45 | 27% | None |
| Power-assisted bicycle | Bicycle | Pedal or none | 1.65 | 27% | None |

### Mobility devices

| Model | Kind | Power | Length (m) | Share | Horn |
|---|---|---|---|---|---|
| Mobility scooter | Seated, four wheels | Pedal or none | 1.36 | 49% | None |
| Seated e-scooter | Seated, two wheels | Pedal or none | 1.30 | 41% | None |
| Standing e-scooter | Standing | Pedal or none | 1.12 | 10% | None |

## Sports cars (0.23.0)

Ten, in `src/traffic/sports.ts`, about 3 in 100 saloons met. Size, engine place, weight, power and top speed follow the kind of car; the bodies are our own shapes, so they don't match photos of any real car, on purpose.
Porsha Karrera, Porsha Kaymen, Porsha Taikun (electric), Ferrary Tribuno, Ferrary Rumo, Lambogina Hurakan, MacLarren 720X, Astin Martyn Vantij, Lotas Emora, Merzedes-Bens GT-Klass.

## Bonnets (0.23.1)

`topLine` in `src/traffic/bodies.ts` shapes every bonnet from the nose to the windscreen: it rises all the way and never curves upwards. `tests/bonnet.test.ts` checks every model.
