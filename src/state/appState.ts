/**
 * Shape of the application state, and its initial value.
 */

import { DEFAULT_YEAR, YEAR_START, YEARS } from '../config/app';
import type {
  IndexName,
  MetaResponse,
  Scene,
  StatRow,
  TileResponse,
} from '../services/IndexService';

export type AsyncStatus = 'idle' | 'loading' | 'ready' | 'error';
export type TileStatus = AsyncStatus | 'unavailable';
export type BasemapId = 'light' | 'imagery';
export type TabId = 'trends' | 'recovery' | 'data';

export interface TileState {
  status: TileStatus;
  tile: TileResponse | null;
  error: string | null;
}

/** Zone attributes as delivered in zones.geojson. */
export interface ZoneFeatureInfo {
  zoneId: string;
  name: string;
  type: 'mined' | 'reference';
  rehabYear: number | null;
  areaHa: number | null;
}

export interface AppState {
  // ---- user selections -------------------------------------------------
  index: IndexName;
  year: number;
  compare: boolean;
  compareYear: number;
  selectedZoneId: string | null;
  basemap: BasemapId;
  /** Index raster opacity, 0-1. */
  rasterOpacity: number;
  tab: TabId;
  methodsOpen: boolean;
  infoCardOpen: boolean;

  // ---- study design ----------------------------------------------------
  meta: MetaResponse | null;
  metaStatus: AsyncStatus;
  metaError: string | null;

  // ---- zone boundaries -------------------------------------------------
  zoneFeatures: ZoneFeatureInfo[];
  geoStatus: AsyncStatus;
  geoError: string | null;

  // ---- statistics ------------------------------------------------------
  /** Rows for the selected year. */
  statsRows: StatRow[];
  statsStatus: AsyncStatus;
  statsError: string | null;
  /** Rows for the compare year (compare mode only). */
  compareStatsRows: StatRow[];
  compareStatsStatus: AsyncStatus;

  /** Rows for every year of the selected index. */
  seriesRows: StatRow[];
  seriesStatus: AsyncStatus;
  seriesError: string | null;

  // ---- raster tiles ----------------------------------------------------
  tilePrimary: TileState;
  tileCompare: TileState;

  // ---- scenes ----------------------------------------------------------
  scenes: Record<number, Scene[]>;
  scenesStatus: AsyncStatus;
  scenesError: string | null;

  // ---- provenance ------------------------------------------------------
  isSample: boolean;
  sourceLabel: string;
}

export const idleTile: TileState = { status: 'idle', tile: null, error: null };

export function initialAppState(isSample: boolean, sourceLabel: string): AppState {
  return {
    index: 'NDVI',
    year: DEFAULT_YEAR,
    compare: false,
    compareYear: YEARS.includes(YEAR_START) ? YEAR_START : YEARS[0],
    selectedZoneId: null,
    basemap: 'light',
    rasterOpacity: 0.85,
    tab: 'trends',
    methodsOpen: false,
    infoCardOpen: false,

    meta: null,
    metaStatus: 'idle',
    metaError: null,

    zoneFeatures: [],
    geoStatus: 'idle',
    geoError: null,

    statsRows: [],
    statsStatus: 'idle',
    statsError: null,
    compareStatsRows: [],
    compareStatsStatus: 'idle',

    seriesRows: [],
    seriesStatus: 'idle',
    seriesError: null,

    tilePrimary: idleTile,
    tileCompare: idleTile,

    scenes: {},
    scenesStatus: 'idle',
    scenesError: null,

    isSample,
    sourceLabel,
  };
}
