/**
 * Data-access contract between the front end and the backend API that fronts
 * Google Earth Engine. The front end never talks to Earth Engine directly.
 *
 * Shapes here mirror docs/api-contract.md exactly. Both MockIndexService and
 * ApiIndexService implement this interface, selected in src/services/index.ts.
 */

export type IndexName = 'NDVI' | 'SAVI';

export interface MetaResponse {
  years: number[];
  season: { startMonth: number; endMonth: number };
  cloudRule: string;
  composite: 'median';
  collection: string[];
  palette: string[];
  domain: { NDVI: [number, number]; SAVI: [number, number] };
}

export interface TileResponse {
  /** XYZ template as returned by Earth Engine getMapId, e.g. ".../{z}/{x}/{y}". */
  urlTemplate: string;
  attribution: string;
  /** ISO 8601 timestamp; re-request the tiles once this has passed. */
  expiresAt: string;
}

export interface StatRow {
  zoneId: string;
  year: number;
  index: IndexName;
  /** null when the zone had no valid pixels that year. */
  mean: number | null;
  sd: number | null;
  validPixels: number;
  totalPixels: number;
}

export interface StatsResponse {
  rows: StatRow[];
}

export interface Scene {
  id: string;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  cloudPct: number;
  sensor: string;
}

export interface ScenesResponse {
  scenes: Scene[];
}

export interface ApiErrorBody {
  error: { code: string; message: string };
}

/** Error thrown by every implementation when a request fails. */
export class IndexServiceError extends Error {
  readonly code: string;
  readonly status: number | null;

  constructor(code: string, message: string, status: number | null = null) {
    super(message);
    this.name = 'IndexServiceError';
    this.code = code;
    this.status = status;
  }
}

export interface IndexService {
  /** True while synthetic sample data is being served; drives the SAMPLE DATA badge. */
  readonly isSample: boolean;
  /** Short label for the header data-source tag. */
  readonly sourceLabel: string;

  getMeta(): Promise<MetaResponse>;
  /** Resolves to null when no raster is available (the mock has no tiles). */
  getTiles(index: IndexName, year: number): Promise<TileResponse | null>;
  getStats(index: IndexName, year: number): Promise<StatsResponse>;
  getSeries(index: IndexName): Promise<StatsResponse>;
  getScenes(year: number): Promise<ScenesResponse>;
}
