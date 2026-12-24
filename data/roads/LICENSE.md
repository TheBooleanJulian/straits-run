# Road data licences

- `island.json`, `streets.json` (the ordinary streets around the exits, made by `tools/import-streets.mjs`), and `public/roads/network.bin` built from it: made from OpenStreetMap by `tools/import-island.mjs` and
  `tools/build-network.ts` from both. © OpenStreetMap contributors, available under the
  [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). `public/roads/buildings.bin` is made from OpenStreetMap building
  outlines by `tools/build-buildings.ts`. All four files are themselves offered under the same licence,
  including the heights and widths we added to `network.bin` and the building heights we estimated. Credit: <https://www.openstreetmap.org/copyright>
- `network.json`: contains information from Road Section Line (September 2026), accessed on 2026-12-22 from the Land Transport
  Authority's LTA DataMall, made available under the terms of the
  [Singapore Open Data Licence 1.0](https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html).
