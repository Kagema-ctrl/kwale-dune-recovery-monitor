/**
 * Basemaps. Both are key-free tile services; each carries its own attribution,
 * and the Landsat/Earth Engine credit is appended to every map.
 */

import L from 'leaflet';
import { DATA_CREDIT } from '../config/app';
import type { BasemapId } from '../state/appState';

export interface BasemapDefinition {
  id: BasemapId;
  label: string;
  url: string;
  attribution: string;
  maxZoom: number;
  /** Subdomains, where the service uses them. */
  subdomains?: string;
}

export const BASEMAPS: BasemapDefinition[] = [
  {
    id: 'light',
    label: 'Light',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    subdomains: 'abcd',
    maxZoom: 19,
    attribution:
      'Basemap &copy; <a href="https://carto.com/attributions">CARTO</a> (Positron), ' +
      'data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
  {
    id: 'imagery',
    label: 'Imagery',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maxZoom: 19,
    attribution:
      'Imagery &copy; <a href="https://www.esri.com/">Esri</a> World Imagery ' +
      '(Maxar, Earthstar Geographics, and the GIS User Community)',
  },
];

export function basemapDefinition(id: BasemapId): BasemapDefinition {
  return BASEMAPS.find((b) => b.id === id) ?? BASEMAPS[0];
}

export function createBasemapLayer(id: BasemapId): L.TileLayer {
  const def = basemapDefinition(id);
  return L.tileLayer(def.url, {
    attribution: `${def.attribution} &middot; ${DATA_CREDIT}`,
    maxZoom: def.maxZoom,
    ...(def.subdomains ? { subdomains: def.subdomains } : {}),
  });
}
