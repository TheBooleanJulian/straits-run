# Low-poly Honta Cyvic FE

Built to `vehicle-sheets/honda/Honda Civic FE Facelift Reference Sheet.png`. Part names, axes and materials are as in `../aldis/README.md`, except:

- **Size:** 4.681 m long without the front plate, 1.802 m wide without mirrors, 1.415 m tall, on a 2.735 m wheelbase. The sheet draws the overhangs about 11% short of its own stated length and the heights 4% over; both are scaled to what is stated.
- **Tail lamps** cross the shut line: the inner end of each belongs to `Boot_Lid`.
- **Lamps:** the clear reversing lamps, the lower row of headlamp lenses and the bumper reflectors are plain colours in `Mechanical`: they do not light up.
- **`Engine_Hybrid`** is there for the shared code; this is the petrol car, so hide it.
- **`Mirror_L`, `Mirror_R`** mark where the game puts its own mirrors, which show a picture.
- No maker's name or badge anywhere: the squares on the nose and boot lid are blank.
