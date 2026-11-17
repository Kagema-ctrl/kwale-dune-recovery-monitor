/**
 * Application-wide configuration.
 * Everything tunable about the study design lives here so that the backend,
 * the Earth Engine script and this front end can be kept in step.
 */

export type DataSource = 'mock' | 'api';

/** First and last year of the analysis. Change here only. */
export const YEAR_START = 2000;
export const YEAR_END = 2025;

/** All analysis years, ascending. */
export const YEARS: number[] = Array.from(
  { length: YEAR_END - YEAR_START + 1 },
  (_, i) => YEAR_START + i,
);

/** Default year shown on first load (most recent). */
export const DEFAULT_YEAR = YEAR_END;

/** Dry-season window used for compositing (1-based months, inclusive). */
export const SEASON = { startMonth: 1, endMonth: 3 } as const;

/** Assumed start of mining disturbance; used by the mock generator only. */
export const MINING_START_YEAR = 2013;

/** Valid-pixel fraction below which a record is flagged "low data quality". */
export const LOW_QUALITY_THRESHOLD = 0.7;

/** Which service implementation to use. One line to switch. */
export const DATA_SOURCE: DataSource =
  (import.meta.env?.VITE_DATA_SOURCE as DataSource) ?? 'mock';

/** Base URL of the backend API. Never contains credentials. */
export const API_BASE_URL: string =
  (import.meta.env?.VITE_API_BASE_URL as string) ?? 'http://localhost:8080';

/** Request timeout for the real API, in milliseconds. */
export const API_TIMEOUT_MS = 30_000;

/** Study-area GeoJSON files, served from /public/data. */
export const DATA_FILES = {
  studyArea: 'data/study_area.geojson',
  miningLease: 'data/mining_lease.geojson',
  zones: 'data/zones.geojson',
  water: 'data/water.geojson',
} as const;

/** Map view defaults (study-area centroid, WGS84). */
export const MAP_DEFAULT_CENTER: [number, number] = [-4.4047, 39.4467];
export const MAP_DEFAULT_ZOOM = 11;

/** Credits shown in the Leaflet attribution control for every view. */
export const DATA_CREDIT =
  'Landsat data: USGS, processed in Google Earth Engine';

/** Human-readable month abbreviations for the season label. */
export const MONTH_ABBR = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

export function seasonLabel(year: number): string {
  const a = MONTH_ABBR[SEASON.startMonth - 1];
  const b = MONTH_ABBR[SEASON.endMonth - 1];
  return `${a}–${b} ${year}`;
}

export function seasonWindowLabel(): string {
  const a = MONTH_ABBR[SEASON.startMonth - 1];
  const b = MONTH_ABBR[SEASON.endMonth - 1];
  return `${a}–${b}`;
}
