# Snow, puddles and roadside parking (0.28.0)

Asked for on 25 December 2026.

1. Rain becomes light rain or a thunderstorm; old saved choices map to the nearest one. Snow is added as a fourth weather.
2. Puddles come from one function with the same sums in GLSL and TypeScript. They cost grip and speed, more the faster the car goes, and throw up water with a sound, for traffic too.
3. Snow lies on whatever faces up, through one wrapper on the outdoor materials, worn thin where wheels run.
4. Roadside lots are listed by `tools/build-parking.ts`. LTA does not publish single roadside lots; URA, which runs that parking, does. Until its file is in `data/source/`, the streets tagged in OpenStreetMap are used.
5. About 86% of the lots hold a car. A parked car is only given a physics body near the player, sleeps until it is hit, and then sounds its alarm.
