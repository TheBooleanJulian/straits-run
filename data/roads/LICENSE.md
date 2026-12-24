# Road data licences

- `island.json`, `streets.json` (the ordinary streets around the exits, made by `tools/import-streets.mjs`), and `public/roads/network.bin` built from it: made from OpenStreetMap by `tools/import-island.mjs` and
  `tools/build-network.ts` from both. © OpenStreetMap contributors, available under the
  [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The files in `public/map/` are made from an
  OpenStreetMap extract by `tools/build-map.ts`. All of these are themselves offered under the same licence,
  including the heights and widths we added to `network.bin`, and the building heights and street heights we estimated. Credit: <https://www.openstreetmap.org/copyright>
- `network.json`: contains information from Road Section Line (September 2026), accessed on 2026-12-22 from the Land Transport
  Authority's LTA DataMall, made available under the terms of the
  [Singapore Open Data Licence 1.0](https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html).
- `public/map/terrain.bin` is made from the Copernicus DEM GLO-30, smoothed: © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018,
  provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by
  delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
