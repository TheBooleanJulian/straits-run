# Low-poly Hylux (double-cab pickup)

Built to `vehicle-sheets/toyota/Toyota Hilux AN120 Reference Sheet.png`. Part names, axes and materials are as in `../aldis/README.md`, except:

- **Size:** 5.325 m long, 1.855 m wide, 1.815 m tall to the roof (the aerial stands 2 cm above it), on a 3.085 m wheelbase. The sheet's side view draws the overhangs about 9% short and the heights 6% tall, so both are scaled to the stated size.
- **Load bed:** always in sight and part of `Body`: painted rails and outer sides, dark (`Mechanical`) floor, walls and wheel boxes. `Boot_Bay` is only the end of its floor, behind the tailgate.
- **`Boot_Lid`** is the tailgate, with the rear plate, the handle and the third brake lamp. Its origin is at its foot, on the inner side, level with the bed's floor. A real one drops outwards (`rotation.x` up to about +1.5); the negative turn the game gives every boot lid tips it inwards, into the bed.
- **Drivetrain:** a diesel set lengthways driving the rear wheels: ladder frame, propeller shaft and leaf springs in `Underside_Detail`. The rear axle is in `Underside`, as it always shows under the tail. `Engine_Hybrid` is one small box: leave it hidden.
- **Grille:** the pale surround is `Mechanical` and comes away with the front bumper, as do the grille and its blank oval.
- **`Mirror_L`, `Mirror_R`** mark where the game puts its own mirrors, which show a picture.
- No maker's name or badge anywhere.
