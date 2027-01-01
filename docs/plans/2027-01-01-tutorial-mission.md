# The tutorial as a mini mission

Status: decided by Julian on 1 January 2027. Replaces the card-by-card tutorial of 0.49.0.

## How it starts

- A fresh player presses **Drive** (the big button or Quick Drive) and is in the mission. Fresh means: has not finished or skipped it, and has driven less than 200 m in this browser. Quitting halfway offers it again on the next Drive.
- Everyone can replay it: **Tutorial** on the main menu and in the pause menu (not during a race).
- The flag is `straits-run.tutorial.v1` in the browser's storage: `open` once begun, `done` once finished or skipped.

## Where

The ECP towards the city from 7.7 km: straight, three lanes, no exit or slip road for 1.5 km. Traffic is off and nobody else is joined until the mission ends. The player drives the vehicle they chose.

## Steps

| | Task on the road | Teaches | Done when |
|---|---|---|---|
| 1 | Drive through the first gate | Accelerating | The car crosses the gate |
| 2 | An arch in the left lane, then one in the right lane | Steering | The car goes through both |
| 3 | Stop in the marked box | Braking | The car stands in the box |
| 4 | While stopped, open the map and the on-board unit's menu | Map and OBU | Both were opened |
| 5 | Boost to the finish gate | Boost | The car crosses the gate after boosting |

Each card names the player's own keys, or the pedals and buttons on a touch screen. With auto throttle on, the first card says the car sets off by itself.

## Nothing can be failed

- A missed target appears again further on.
- Off the road or the wrong way for four seconds: the car is put back.
- **Skip** ends it at any time and goes to the chosen start, or back to where the player was on a replay from the pause menu.
- Finishing leaves the player driving on the ECP. The last card says how to pause and where to replay.
