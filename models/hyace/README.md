# Low-poly Hyace

Built to `vehicle-sheets/toyota/Toyota Hiace H200 Reference Sheet.png`. A goods van. Part names, axes and materials are as in `../aldis/README.md`, except:

- **Size:** 5.38 m long, 1.88 m wide without mirrors, 2.285 m tall, on a 3.11 m wheelbase. The sheet's side view draws the overhangs 14% longer than its own printed length, so they are shortened to it; its front and rear views are drawn low for their width, so heights come from the side view.
- **Wheels:** 0.38 m radius, between the sheet's drawing (0.41 m) and the real tyre (about 0.345 m).
- **Bumpers** are `Trim`, dark whatever the paint. The grille's bars, the blank ovals and the pale band of the tail lamps are `Mechanical`, with a swatch of their own, `chrome`.
- **`Boot_Lid`** is the tailgate. It hinges at the back of the roof and carries the rear window. `Boot_Bay` is the load floor, a bulkhead and two parcels.
- **`Engine`** is only the front end of a diesel four, as the rest lies under the front seats; `Underside_Detail` has the propeller shaft and rear axle. `Engine_Hybrid` is one small box.
- **`Mirror_L`, `Mirror_R`** mark where the game puts its own mirrors, which show a picture.
- No maker's name or badge: the ovals are blank.
- `../render.py` frames a saloon and cuts this van's roof off; stand further back to see all of it.
