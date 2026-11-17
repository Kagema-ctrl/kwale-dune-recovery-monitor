/**
 * The controller owns the store and is the only place that calls the service.
 *
 * Components dispatch intent (setIndex, setYear, selectZone, ...) and read
 * state; they never fetch. Stale responses are discarded with a per-load token
 * so that a slow Earth Engine reply cannot overwrite a newer selection.
 */

import { YEARS } from '../config/app';
import { loadGeoBundle, zoneInfoFromCollection, type GeoBundle } from '../services/geoData';
import { IndexServiceError, type IndexName, type IndexService } from '../services/IndexService';
import { createStore, type Store } from './store';
import {
  idleTile,
  initialAppState,
  type AppState,
  type BasemapId,
  type TabId,
} from './appState';

function messageFor(err: unknown): string {
  if (err instanceof IndexServiceError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Unexpected error';
}

export class AppController {
  readonly store: Store<AppState>;
  private readonly service: IndexService;

  /** GeoJSON bundle, kept outside the store: large and never mutated. */
  private geo: GeoBundle | null = null;
  private readonly geoListeners = new Set<(bundle: GeoBundle) => void>();

  private statsToken = 0;
  private compareStatsToken = 0;
  private seriesToken = 0;
  private tileToken = 0;
  private compareTileToken = 0;

  constructor(service: IndexService) {
    this.service = service;
    this.store = createStore<AppState>(
      initialAppState(service.isSample, service.sourceLabel),
    );
  }

  get state(): AppState {
    return this.store.getState();
  }

  private patch(patch: Partial<AppState>): void {
    this.store.setState(patch);
  }

  // ---- bootstrap -------------------------------------------------------

  async init(): Promise<void> {
    await Promise.all([this.loadGeo(), this.loadMeta()]);
    await Promise.all([
      this.loadSeries(),
      this.loadStats(),
      this.loadTiles(),
      this.loadScenes(this.state.year),
    ]);
  }

  onGeo(listener: (bundle: GeoBundle) => void): () => void {
    if (this.geo) listener(this.geo);
    this.geoListeners.add(listener);
    return () => this.geoListeners.delete(listener);
  }

  private async loadGeo(): Promise<void> {
    this.patch({ geoStatus: 'loading', geoError: null });
    try {
      const bundle = await loadGeoBundle();
      this.geo = bundle;
      this.patch({
        zoneFeatures: zoneInfoFromCollection(bundle.zones),
        geoStatus: 'ready',
      });
      for (const listener of this.geoListeners) listener(bundle);
    } catch (err) {
      this.patch({ geoStatus: 'error', geoError: messageFor(err) });
    }
  }

  private async loadMeta(): Promise<void> {
    this.patch({ metaStatus: 'loading', metaError: null });
    try {
      const meta = await this.service.getMeta();
      this.patch({ meta, metaStatus: 'ready' });
    } catch (err) {
      this.patch({ metaStatus: 'error', metaError: messageFor(err) });
    }
  }

  // ---- loads -----------------------------------------------------------

  async loadStats(): Promise<void> {
    const token = ++this.statsToken;
    const { index, year } = this.state;
    this.patch({ statsStatus: 'loading', statsError: null });
    try {
      const { rows } = await this.service.getStats(index, year);
      if (token !== this.statsToken) return;
      this.patch({ statsRows: rows, statsStatus: 'ready' });
    } catch (err) {
      if (token !== this.statsToken) return;
      this.patch({ statsRows: [], statsStatus: 'error', statsError: messageFor(err) });
    }
  }

  async loadCompareStats(): Promise<void> {
    const token = ++this.compareStatsToken;
    const { index, compare, compareYear } = this.state;
    if (!compare) {
      this.patch({ compareStatsRows: [], compareStatsStatus: 'idle' });
      return;
    }
    this.patch({ compareStatsStatus: 'loading' });
    try {
      const { rows } = await this.service.getStats(index, compareYear);
      if (token !== this.compareStatsToken) return;
      this.patch({ compareStatsRows: rows, compareStatsStatus: 'ready' });
    } catch {
      if (token !== this.compareStatsToken) return;
      this.patch({ compareStatsRows: [], compareStatsStatus: 'error' });
    }
  }

  async loadSeries(): Promise<void> {
    const token = ++this.seriesToken;
    const { index } = this.state;
    this.patch({ seriesStatus: 'loading', seriesError: null });
    try {
      const { rows } = await this.service.getSeries(index);
      if (token !== this.seriesToken) return;
      this.patch({ seriesRows: rows, seriesStatus: 'ready' });
    } catch (err) {
      if (token !== this.seriesToken) return;
      this.patch({ seriesRows: [], seriesStatus: 'error', seriesError: messageFor(err) });
    }
  }

  async loadTiles(): Promise<void> {
    const token = ++this.tileToken;
    const { index, year } = this.state;
    this.patch({ tilePrimary: { status: 'loading', tile: null, error: null } });
    try {
      const tile = await this.service.getTiles(index, year);
      if (token !== this.tileToken) return;
      this.patch({
        tilePrimary: tile
          ? { status: 'ready', tile, error: null }
          : { status: 'unavailable', tile: null, error: null },
      });
    } catch (err) {
      if (token !== this.tileToken) return;
      this.patch({ tilePrimary: { status: 'error', tile: null, error: messageFor(err) } });
    }
  }

  async loadCompareTiles(): Promise<void> {
    const token = ++this.compareTileToken;
    const { index, compare, compareYear } = this.state;
    if (!compare) {
      this.patch({ tileCompare: idleTile });
      return;
    }
    this.patch({ tileCompare: { status: 'loading', tile: null, error: null } });
    try {
      const tile = await this.service.getTiles(index, compareYear);
      if (token !== this.compareTileToken) return;
      this.patch({
        tileCompare: tile
          ? { status: 'ready', tile, error: null }
          : { status: 'unavailable', tile: null, error: null },
      });
    } catch (err) {
      if (token !== this.compareTileToken) return;
      this.patch({ tileCompare: { status: 'error', tile: null, error: messageFor(err) } });
    }
  }

  /** Scenes are cached in state per year; the methods drawer lists them. */
  async loadScenes(year: number): Promise<void> {
    if (this.state.scenes[year]) return;
    this.patch({ scenesStatus: 'loading', scenesError: null });
    try {
      const { scenes } = await this.service.getScenes(year);
      this.patch({
        scenes: { ...this.state.scenes, [year]: scenes },
        scenesStatus: 'ready',
      });
    } catch (err) {
      this.patch({ scenesStatus: 'error', scenesError: messageFor(err) });
    }
  }

  /** Load every year's scenes, for the methods drawer's per-year list. */
  async loadAllScenes(): Promise<void> {
    this.patch({ scenesStatus: 'loading', scenesError: null });
    try {
      const entries = await Promise.all(
        YEARS.filter((year) => !this.state.scenes[year]).map(async (year) => {
          const { scenes } = await this.service.getScenes(year);
          return [year, scenes] as const;
        }),
      );
      this.patch({
        scenes: { ...this.state.scenes, ...Object.fromEntries(entries) },
        scenesStatus: 'ready',
      });
    } catch (err) {
      this.patch({ scenesStatus: 'error', scenesError: messageFor(err) });
    }
  }

  /** Re-run everything after an error banner retry. */
  async retryAll(): Promise<void> {
    if (!this.geo || this.state.geoStatus === 'error') await this.loadGeo();
    if (this.state.metaStatus !== 'ready') await this.loadMeta();
    await Promise.all([
      this.loadSeries(),
      this.loadStats(),
      this.loadTiles(),
      this.loadCompareStats(),
      this.loadCompareTiles(),
    ]);
  }

  // ---- actions ---------------------------------------------------------

  setIndex(index: IndexName): void {
    if (this.state.index === index) return;
    this.patch({ index });
    void this.loadSeries();
    void this.loadStats();
    void this.loadTiles();
    void this.loadCompareStats();
    void this.loadCompareTiles();
  }

  setYear(year: number): void {
    const clamped = Math.min(YEARS[YEARS.length - 1], Math.max(YEARS[0], Math.round(year)));
    if (this.state.year === clamped) return;
    this.patch({ year: clamped });
    void this.loadStats();
    void this.loadTiles();
    void this.loadScenes(clamped);
  }

  stepYear(delta: number): void {
    this.setYear(this.state.year + delta);
  }

  setCompareYear(year: number): void {
    const clamped = Math.min(YEARS[YEARS.length - 1], Math.max(YEARS[0], Math.round(year)));
    if (this.state.compareYear === clamped) return;
    this.patch({ compareYear: clamped });
    void this.loadCompareStats();
    void this.loadCompareTiles();
    void this.loadScenes(clamped);
  }

  setCompare(compare: boolean): void {
    if (this.state.compare === compare) return;
    this.patch({ compare });
    void this.loadCompareStats();
    void this.loadCompareTiles();
    if (compare) void this.loadScenes(this.state.compareYear);
  }

  toggleCompare(): void {
    this.setCompare(!this.state.compare);
  }

  selectZone(zoneId: string | null): void {
    this.patch({ selectedZoneId: zoneId, infoCardOpen: zoneId !== null });
  }

  closeInfoCard(): void {
    this.patch({ infoCardOpen: false });
  }

  setBasemap(basemap: BasemapId): void {
    this.patch({ basemap });
  }

  setRasterOpacity(opacity: number): void {
    this.patch({ rasterOpacity: Math.min(1, Math.max(0, opacity)) });
  }

  setTab(tab: TabId): void {
    this.patch({ tab });
  }

  setMethodsOpen(open: boolean): void {
    this.patch({ methodsOpen: open });
    if (open) void this.loadAllScenes();
  }

  toggleMethods(): void {
    this.setMethodsOpen(!this.state.methodsOpen);
  }
}
