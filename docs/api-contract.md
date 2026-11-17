# API contract — Kwale Dune Recovery Monitor

Version 0.1 (draft, 2026-11-17)

The analysis engine is Google Earth Engine. The front end **never** calls Earth
Engine directly: it only calls the endpoints below, which the backend serves.
All Earth Engine credentials stay server-side.

- Base URL: `VITE_API_BASE_URL` (no trailing slash), e.g. `http://localhost:8080`
- All responses are `application/json; charset=utf-8`
- `index` is `"NDVI"` or `"SAVI"` (case-sensitive)
- `year` is a four-digit integer that appears in `GET /api/meta` → `years`
- Numbers are unrounded; rounding for display is the front end's business
- A missing statistic is `null`, never `0`

`src/services/MockIndexService.ts` implements these shapes exactly, so the mock
and the real backend are interchangeable.

---

## `GET /api/meta`

Study design and visualisation parameters. Called once on load.

```json
{
  "years": [2000, 2001, "…", 2025],
  "season": { "startMonth": 1, "endMonth": 3 },
  "cloudRule": "CFMask: pixels flagged cloud, cloud shadow, dilated cloud or snow are masked; scenes with >60% scene cloud cover are excluded",
  "composite": "median",
  "collection": [
    "LANDSAT/LT05/C02/T1_L2",
    "LANDSAT/LE07/C02/T1_L2",
    "LANDSAT/LC08/C02/T1_L2",
    "LANDSAT/LC09/C02/T1_L2"
  ],
  "palette": ["#8C510A", "#D8B365", "#F6E8C3", "#C7E9C0", "#74C476", "#238B45", "#00441B"],
  "domain": { "NDVI": [-0.1, 0.9], "SAVI": [-0.1, 1.0] }
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `years` | `number[]` | Ascending. Years with no usable scene are still listed; their statistics come back `null`. |
| `season` | `{startMonth, endMonth}` | 1-based, inclusive. The dry-season compositing window. |
| `cloudRule` | `string` | Human-readable; shown verbatim in the methods drawer. |
| `composite` | `"median"` | Per-pixel reducer across the season's scenes. |
| `collection` | `string[]` | Earth Engine collection ids actually used. |
| `palette` | `string[]` | Must equal `INDEX_PALETTE` in `src/config/palette.ts`. |
| `domain` | `{NDVI, SAVI}` | `[min, max]` display domain per index. Values outside are clamped. |

## `GET /api/tiles?index=&year=`

An XYZ tile template for the index raster, as produced by Earth Engine
`getMapId()`. Earth Engine map ids are short-lived.

```json
{
  "urlTemplate": "https://earthengine.googleapis.com/v1/projects/ee-x/maps/abc123/tiles/{z}/{x}/{y}",
  "attribution": "Landsat data: USGS, processed in Google Earth Engine",
  "expiresAt": "2026-11-17T12:30:00.000Z"
}
```

- `urlTemplate` uses the `{z}/{x}/{y}` placeholders Leaflet expects.
- The front end re-requests the endpoint once `expiresAt` has passed, and
  caches the response per `index`+`year` until then.
- `204 No Content` (or `urlTemplate: null`) means no raster is available for
  that index/year; the map then shows a "raster preview not connected" notice
  instead of an error.

## `GET /api/stats?index=&year=`

Zonal statistics for one index and one year, one row per **available** zone.

```json
{
  "rows": [
    {
      "zoneId": "central_dune",
      "year": 2019,
      "index": "NDVI",
      "mean": 0.412,
      "sd": 0.087,
      "validPixels": 1684,
      "totalPixels": 1910
    }
  ]
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `zoneId` | `string` | Matches `zone_id` in `zones.geojson`. |
| `year` | `number` | Echoes the request. |
| `index` | `"NDVI" \| "SAVI"` | Echoes the request. |
| `mean`, `sd` | `number \| null` | `null` together when `validPixels === 0`. |
| `validPixels` | `number` | Unmasked pixels after the cloud rule **and** after the water mask. |
| `totalPixels` | `number` | Pixels in the zone at 30 m, before masking. |

Water bodies in `water.geojson` are excluded by the engine, so they never
contribute to `validPixels`. The front end flags a row as "low data quality"
when `validPixels / totalPixels < 0.7`.

## `GET /api/stats/series?index=`

The same row shape, for every year and every available zone. Used by the
figures and the CSV export. Sorted by `zoneId`, then `year`.

```json
{ "rows": [ { "zoneId": "central_dune", "year": 2000, "index": "NDVI", "mean": 0.701, "sd": 0.052, "validPixels": 1832, "totalPixels": 1910 } ] }
```

## `GET /api/scenes?year=`

The scenes that went into that year's composite, for the methods drawer.

```json
{
  "scenes": [
    { "id": "LC08_166062_20190118", "date": "2019-01-18", "cloudPct": 7.4, "sensor": "LANDSAT_8" }
  ]
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | Earth Engine image id (`system:index`). |
| `date` | `string` | `YYYY-MM-DD`, acquisition date. |
| `cloudPct` | `number` | Scene-level cloud cover, percent. |
| `sensor` | `string` | e.g. `LANDSAT_5`, `LANDSAT_7`, `LANDSAT_8`, `LANDSAT_9`. |

An empty `scenes` array is valid and means no scene passed the cloud rule.

---

## Errors

Any non-2xx response carries:

```json
{ "error": { "code": "BAD_REQUEST", "message": "Unknown index 'EVI'" } }
```

| HTTP | `code` | When |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Missing or unparseable `index` / `year`. |
| 404 | `NOT_FOUND` | Year outside `meta.years`, or unknown zone. |
| 429 | `RATE_LIMITED` | Earth Engine quota exhausted; `Retry-After` set if known. |
| 500 | `ENGINE_ERROR` | Earth Engine computation failed. |
| 504 | `ENGINE_TIMEOUT` | Earth Engine did not return in time. |

Client behaviour (`ApiIndexService`): 30 s timeout, one retry on network error
/ timeout / 5xx, no retry on 4xx, in-memory cache per endpoint and parameters.

## Notes for the backend

- Earth Engine zonal reductions can take several seconds; the front end shows a
  loading state and does not treat slowness as failure before the timeout.
- `palette` and `domain` must stay identical to `src/config/palette.ts` so that
  the raster tiles and the front-end legend describe the same thing.
- Statistics are expected at Landsat native 30 m resolution.
