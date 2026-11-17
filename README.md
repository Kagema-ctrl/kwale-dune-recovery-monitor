# Kwale Dune Recovery Monitor

Front end for an MSc study of vegetation recovery at the Base Titanium mineral
sands mine in Kwale, Kenya. It compares NDVI and SAVI over time between mined /
rehabilitated dune zones and natural reference forests.

The analysis engine is **Google Earth Engine**, behind a small backend API. This
front end never talks to Earth Engine directly: it only calls our API. The
backend does not exist yet, so the app currently runs against a deterministic
**mock** implementation of the contract and shows a **SAMPLE DATA** badge on
every view while it does.

- Stack: Vite + TypeScript, no UI framework. Leaflet 1.9 for mapping,
  Observable Plot for figures, Vitest for tests.
- No ArcGIS Maps SDK, Calcite, esri-leaflet or Leaflet UI-kit plugins: the layer
  toggles, legend, info card, compare mode and drawer are plain DOM and CSS.

---

## Setup

Requires Node 20 or newer (developed on Node 24).

```bash
npm install
cp .env.example .env     # Windows: copy .env.example .env
npm run dev              # http://localhost:5173
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with hot reload |
| `npm run build` | Type-check (`tsc --noEmit`) then production build into `dist/` |
| `npm run preview` | Serve the built `dist/` |
| `npm test` | Vitest, once |
| `npm run test:watch` | Vitest, watching |

### Environment

`.env` (see `.env.example`) holds two variables and **no secrets** — every
Earth Engine credential stays on the backend:

```ini
VITE_API_BASE_URL=http://localhost:8080
VITE_DATA_SOURCE=mock          # mock | api
```

## Switching from the mock to the real API

One line. Either set it in `.env`:

```ini
VITE_DATA_SOURCE=api
VITE_API_BASE_URL=https://api.example.org
```

…or change the default in [src/config/app.ts](src/config/app.ts) (`DATA_SOURCE`).
`createIndexService()` in [src/services/index.ts](src/services/index.ts) then
returns `ApiIndexService` instead of `MockIndexService`, and because both
implement the same `IndexService` interface nothing else changes. The SAMPLE DATA
badge disappears on its own: it is driven by `service.isSample`.

`ApiIndexService` adds a 30 s timeout, one retry on network error / timeout /
5xx, in-memory caching per index and year, and re-requests tile templates once
`expiresAt` has passed. It is covered by unit tests with a mocked `fetch`
([src/services/\_\_tests\_\_/ApiIndexService.test.ts](src/services/__tests__/ApiIndexService.test.ts)),
since it cannot be exercised end to end yet.

---

## Data files

WGS84 GeoJSON, served as static assets from **`public/data/`**:

| File | Contents |
| --- | --- |
| `study_area.geojson` | Study area boundary, ~29,300 ha (dashed outline) |
| `mining_lease.geojson` | Special Mining Lease outline, ~2,620 ha (source to be confirmed) |
| `zones.geojson` | Analysis zones: `zone_id`, `name`, `type` (`mined` \| `reference`), `rehab_year` (nullable), `area_ha` |
| `water.geojson` | 14 water bodies, drawn as a hatched mask and excluded from statistics by the engine |

`kwale_app_data/` holds the original delivery of the same four files and is not
read by the app; `public/data/` is the copy the app serves.

### Adding a zone

Six zones are planned. Only **Central Dune** has a boundary so far; the other
five are listed in the UI as "boundary pending", greyed out, and are never drawn
or charted.

To add one:

1. Append its feature to `public/data/zones.geojson` with the **same `zone_id`**
   as the registry entry, and `type`, `rehab_year`, `area_ha` filled in.
2. In [src/config/zones.ts](src/config/zones.ts), set `available: true` on that
   zone.

That is the whole change — no other code edits. The zone appears in the list,
on the map, in both figures, in the Sen's slope table and in the CSV. A zone
whose flag is on but whose polygon is still missing stays pending, so the two
can be done in either order. Keep `zone_id` stable: the same file is uploaded to
Earth Engine as an asset and the backend keys its zonal statistics on these ids.

| `zone_id` | Name | Type | Colour (Okabe-Ito) |
| --- | --- | --- | --- |
| `central_dune` | Central Dune | mined | vermillion `#D55E00` |
| `south_dune` | South Dune | mined | orange `#E69F00` |
| `bumamani` | Bumamani | mined | reddish purple `#CC79A7` |
| `north_dune` | North Dune | mined | yellow `#F0E442` |
| `gongoni_forest` | Gongoni Forest | reference | bluish green `#009E73` |
| `buda_forest` | Buda Forest | reference | blue `#0072B2` |

Until a reference forest is delivered, the recovery ratio cannot be computed
(it needs a reference mean for the same year), so Fig. 2 and the slope table
show an explicit empty state rather than a misleading number.

---

## API contract

Full contract, with field tables, error codes and client behaviour:
**[docs/api-contract.md](docs/api-contract.md)**. The mock matches it exactly.

| Endpoint | Returns |
| --- | --- |
| `GET /api/meta` | years, season window, cloud rule, composite, collections, palette, domains |
| `GET /api/tiles?index=&year=` | `{ urlTemplate, attribution, expiresAt }` — XYZ template from Earth Engine `getMapId` |
| `GET /api/stats?index=&year=` | `{ rows: [{ zoneId, year, index, mean, sd, validPixels, totalPixels }] }` |
| `GET /api/stats/series?index=` | the same rows for every year |
| `GET /api/scenes?year=` | `{ scenes: [{ id, date, cloudPct, sensor }] }` |
| errors | `{ error: { code, message } }` with an appropriate HTTP status |

`mean` and `sd` are `null` together when a zone had no valid pixels. The UI
flags a row "low data quality" when `validPixels / totalPixels < 0.7`.

The palette and domains in [src/config/palette.ts](src/config/palette.ts) are
the same values the backend must use for the Earth Engine visualisation, so the
raster and the legend describe the same thing.

### What the mock does

[src/services/MockIndexService.ts](src/services/MockIndexService.ts) generates
values from a seeded RNG (no `Math.random`), so a given zone, year and index
always yields the same number:

- mined zones sit near forest values, drop during an assumed disturbance period
  from 2013 onwards, then recover asymptotically towards, but not to, the
  reference level;
- reference forests stay stable with small inter-annual noise;
- 2003, 2011, 2016 and 2022 have thin coverage, and 2008 has none for mined
  zones, so the "low data quality" and missing-value paths are exercised;
- `getTiles` returns `null`, so the map shows "raster preview not connected";
- every call waits 300–1500 ms, so the loading states are exercised.

CSV exports taken while the mock is active carry a `# source: sample data`
header line plus a warning line, so a downloaded file cannot be mistaken for
real measurements.

---

## Layout and behaviour

```
Header            title, period, data-source tag, SAMPLE DATA badge, Methods
Control rail      index (NDVI | SAVI), year (slider + prev/next), compare, zone list
Map               basemap toggle, study area, lease, zones, water mask,
                  index raster + opacity, scale bar, legend, info card
Analysis panel    Trends (Fig. 1) · Recovery (Fig. 2 + Sen's slope) · Data (table + CSV)
Methods drawer    source, season, cloud rule, compositing, formulas, scene lists
```

Everything is driven from one store ([src/state/store.ts](src/state/store.ts),
[src/state/controller.ts](src/state/controller.ts)): changing the index, year,
compare mode or selected zone updates the map, legend, info card, figures and
table together. Derived values are pure functions in
[src/state/selectors.ts](src/state/selectors.ts).

Compare mode opens a second Leaflet map, kept in step by our own
[src/map/syncMaps.ts](src/map/syncMaps.ts). Both maps call `invalidateSize()`
whenever the region resizes (`ResizeObserver` plus the window `resize` event),
so panels opening or compare toggling never leaves a map mis-sized. Layout is
checked at 1440 px, 1024 px and 375 px with no horizontal page scroll; the
analysis panel moves below the map under 1280 px and the rail stacks under
880 px.

### Accessibility

- Full keyboard operation: segmented control and tabs follow the ARIA
  radiogroup/tablist patterns, the year slider is a native range input, the zone
  list is a list of buttons, and Escape closes the drawer and the info card.
- Visible focus rings everywhere, AA contrast, ARIA labels on every control.
- Each figure carries a text summary that states the actual values, so the SVG
  is not the only way to read it.
- `prefers-reduced-motion` is respected.

---

## Project structure

```
public/data/          GeoJSON study inputs (served as static assets)
docs/api-contract.md  the contract the backend must implement
src/
  config/             app.ts (years, season, source), zones.ts (registry), palette.ts (ramp + domains)
  services/           IndexService.ts (interface), MockIndexService, ApiIndexService, geoData, rng
  state/              store.ts, appState.ts, controller.ts, selectors.ts
  map/                MapView.ts, basemaps.ts, layers.ts, syncMaps.ts
  components/         Header, ControlRail, IndexToggle, YearSelector, CompareControl, ZoneList,
                      MapRegion, Legend, InfoCard, AnalysisPanel, TrendsTab, RecoveryTab, DataTab,
                      MethodsDrawer, figure.ts
  charts/             trends.ts (Fig. 1), recovery.ts (Fig. 2)
  utils/              recovery.ts, sens.ts, csv.ts, format.ts  (+ __tests__)
  styles/             tokens.css, base.css, layout.css, components.css, leaflet.css
```

### Tested utilities

- `recoveryRatio(zoneMean, referenceMeans[])` — zone mean ÷ mean of the
  reference means for the same year; `null` when either side is missing.
- `sensSlope(years[], values[])` — Theil-Sen median of pairwise slopes,
  ignoring nulls; robust to the occasional cloud-affected year.
- `toCSV(rows, options)` — RFC 4180 escaping, comment header lines, nulls as
  empty fields.
- Number formatting — indices to 3 decimals, areas to 1 decimal with `ha`,
  percentages to 1 decimal, `—` for missing values, never `0`.

`npm test` runs 103 tests covering these, the seeded RNG, both service
implementations and the whole state layer (including "flip the `available`
flag and the zone appears").

---

## Attributions

Credited in Leaflet's attribution control on every map:

- **CARTO Positron** basemap — © CARTO, data © OpenStreetMap contributors
- **Esri World Imagery** — © Esri (Maxar, Earthstar Geographics, and the GIS
  User Community)
- **Landsat data: USGS, processed in Google Earth Engine**

Fonts: IBM Plex Sans and IBM Plex Mono via Google Fonts.

## Known gaps

- The backend does not exist yet, so `ApiIndexService` is unit-tested but not
  verified end to end, and no real raster has been displayed.
- Five of the six zone boundaries are pending; until a reference forest arrives,
  Fig. 2 and the recovery table have nothing to compute.
- `rehab_year` is `null` for Central Dune, so the Sen's slope table falls back
  to the assumed mining start (2013) and marks the row with an asterisk.
- The mining lease area (~2,620 ha) still needs its source confirmed.
