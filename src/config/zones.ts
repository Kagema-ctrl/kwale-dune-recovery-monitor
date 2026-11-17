/**
 * Zone registry.
 *
 * All six planned analysis zones are declared here. `available: false` means the
 * polygon has not been delivered into public/data/zones.geojson yet: the zone is
 * listed in the UI as "boundary pending", greyed out, never drawn and never charted.
 *
 * To add a zone: append its feature to zones.geojson using the same `zone_id`,
 * then flip `available` to true here. No other code change is needed.
 *
 * `zone_id` values are stable: the same zones.geojson is uploaded to Earth Engine
 * as an asset and the backend keys its zonal statistics on these ids.
 */

export type ZoneType = 'mined' | 'reference';

export interface ZoneConfig {
  /** Stable identifier, shared with zones.geojson, the API and Earth Engine. */
  id: string;
  name: string;
  type: ZoneType;
  /** Okabe-Ito colour; vermillion/orange/purple/yellow for mined, greens/blues for reference. */
  color: string;
  /** Boundary present in zones.geojson? */
  available: boolean;
  /** Declared rehabilitation year; the GeoJSON value wins when it is present. */
  rehabYear: number | null;
  /** Nominal area, used only for the pending-zone listing before a polygon exists. */
  nominalAreaHa: number | null;
}

export const ZONES: ZoneConfig[] = [
  {
    id: 'central_dune',
    name: 'Central Dune',
    type: 'mined',
    color: '#D55E00', // vermillion
    available: true,
    rehabYear: null,
    nominalAreaHa: 171.9,
  },
  {
    id: 'south_dune',
    name: 'South Dune',
    type: 'mined',
    color: '#E69F00', // orange
    available: false,
    rehabYear: null,
    nominalAreaHa: null,
  },
  {
    id: 'bumamani',
    name: 'Bumamani',
    type: 'mined',
    color: '#CC79A7', // reddish purple
    available: false,
    rehabYear: null,
    nominalAreaHa: null,
  },
  {
    id: 'north_dune',
    name: 'North Dune',
    type: 'mined',
    color: '#F0E442', // yellow
    available: false,
    rehabYear: null,
    nominalAreaHa: null,
  },
  {
    id: 'gongoni_forest',
    name: 'Gongoni Forest',
    type: 'reference',
    color: '#009E73', // bluish green
    available: false,
    rehabYear: null,
    nominalAreaHa: null,
  },
  {
    id: 'buda_forest',
    name: 'Buda Forest',
    type: 'reference',
    color: '#0072B2', // blue
    available: false,
    rehabYear: null,
    nominalAreaHa: null,
  },
];

const BY_ID = new Map(ZONES.map((z) => [z.id, z]));

export function zoneConfig(id: string): ZoneConfig | undefined {
  return BY_ID.get(id);
}

export function zoneColor(id: string): string {
  return BY_ID.get(id)?.color ?? '#5F5F5A';
}

export function zoneName(id: string): string {
  return BY_ID.get(id)?.name ?? id;
}

export function availableZones(): ZoneConfig[] {
  return ZONES.filter((z) => z.available);
}

export function availableZoneIds(): string[] {
  return availableZones().map((z) => z.id);
}

export function referenceZoneIds(): string[] {
  return availableZones().filter((z) => z.type === 'reference').map((z) => z.id);
}

export function minedZoneIds(): string[] {
  return availableZones().filter((z) => z.type === 'mined').map((z) => z.id);
}

export const ZONE_TYPE_LABEL: Record<ZoneType, string> = {
  mined: 'Mined',
  reference: 'Reference',
};
