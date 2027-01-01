# Metal badges for the makers

The 34 emblems in `public/emblems` (33 makers and a plain wheel for the rest: the garage's grid of makers, and the vehicle's card) are good drawings in flat
colour. This gives them all one finish, so they look like badges cast in metal. They stay in menus only, never on a vehicle.

## The look

A car badge: a raised chrome rim, a field of coloured lacquer inside it, and the maker's figure standing up from the field
in chrome or gold. Each maker keeps its figure, outline, letters and main colour. What was a thin coloured ring round
nothing (Doyoda, Honta, Hyno, Maksus, Yamahar) becomes a chrome ring round a field of that colour, which makes the figure
bright on dark instead of colour on dark.

## The metal finish

Light comes from above, the same on all of them. Five layers, from the back:

1. **Depth:** the shape again, dark and a little lower, so the badge has a thickness.
2. **Edge:** a thin dark line, so the chrome holds on the light theme as well.
3. **Rim:** bright at the top, dark at the bottom.
4. **Face:** chrome with a horizon across the middle (sky, dark line, ground), or the maker's lacquer.
5. **Gloss:** on lacquer only, a pale reflection over the upper half that stops at a clean line.

Chrome is made of the design tokens' own blue-greys and white (`ink`, `ink-muted`, `ink-faint`, `line`, `line-strong`,
`surface`, both themes), so it belongs with the panels round it. Gold and the lacquers are the colours the emblems already
had. No new colour comes in; a test holds the list.

No SVG filters, no blur, no animation: plain shapes and gradients stay sharp at any size and cost a phone nothing.

## At phone size

The sizes are about 100 px in the grid, 52 px on the card, and 38 px on the card of a phone on its side.

- Rims are about 1 px at 52 px, so they still show as a bright edge. Finer lines are for the grid only.
- The figure must be told from its field by lightness, not only by colour.
- Small lettering may blur at 38 px: the maker's name always stands beside the badge there.

## How it is made

`tools/emblems.ts` holds the drawings and the finish once, and `npm run emblems` writes the files. A test checks that the
files are what the tool writes, so a change to the finish reaches all of them. The older checks stay as they are: one file
for every maker, under 6,000 characters, standing alone.
