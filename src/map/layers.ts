/**
 * Vector layer styling: study area, mining lease, zones, water mask.
 */

import L from 'leaflet';
import type { GeoBundle, ZoneCollection } from '../services/geoData';
import type { ZoneView } from '../state/selectors';

const HATCH_ID = 'water-hatch';

/**
 * One hidden SVG holds the hatch pattern. Leaflet paths live in the same
 * document, so `fill: url(#water-hatch)` resolves; a CSS fill beats the
 * presentation attribute Leaflet writes, so no per-path work is needed.
 */
export function ensureWaterHatch(): void {
  if (document.getElementById(HATCH_ID)) return;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'water-hatch-defs');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `
    <defs>
      <pattern id="${HATCH_ID}" width="6" height="6" patternUnits="userSpaceOnUse"
               patternTransform="rotate(45)">
        <rect width="6" height="6" fill="rgba(122,155,181,0.22)"></rect>
        <line x1="0" y1="0" x2="0" y2="6" stroke="#7A9BB5" stroke-width="1.4"></line>
      </pattern>
    </defs>`;
  document.body.appendChild(svg);

  const style = document.createElement('style');
  style.textContent = `.water-mask path, path.water-mask { fill: url(#${HATCH_ID}); }`;
  document.head.appendChild(style);
}

export const studyAreaStyle: L.PathOptions = {
  color: '#3D3D38',
  weight: 1.5,
  dashArray: '6 4',
  fill: false,
  interactive: false,
};

export const leaseStyle: L.PathOptions = {
  color: '#1A1A1A',
  weight: 1.5,
  fill: false,
  interactive: false,
};

export const waterStyle: L.PathOptions = {
  color: '#7A9BB5',
  weight: 0.8,
  fillColor: '#7A9BB5',
  fillOpacity: 0.35,
  interactive: false,
  className: 'water-mask',
};

/** Zone fill: mined zones hatch-free solid tint, reference zones lighter. */
export function zoneStyle(zone: ZoneView, selected: boolean): L.PathOptions {
  return {
    color: zone.color,
    weight: selected ? 3 : 1.6,
    fillColor: zone.color,
    fillOpacity: selected ? 0.35 : zone.type === 'mined' ? 0.22 : 0.16,
    dashArray: zone.type === 'reference' ? '4 3' : undefined,
  };
}

export function createStudyAreaLayer(bundle: GeoBundle): L.GeoJSON {
  return L.geoJSON(bundle.studyArea, { style: studyAreaStyle, pane: 'studyAreaPane' });
}

export function createLeaseLayer(bundle: GeoBundle): L.GeoJSON {
  return L.geoJSON(bundle.miningLease, { style: leaseStyle, pane: 'leasePane' });
}

export function createWaterLayer(bundle: GeoBundle): L.GeoJSON {
  ensureWaterHatch();
  return L.geoJSON(bundle.water, { style: waterStyle, pane: 'waterPane' });
}

/** Only zones declared available AND present in the GeoJSON are drawn. */
export function drawableZoneFeatures(zones: ZoneCollection, drawnIds: Set<string>) {
  return (zones.features ?? []).filter((feature) =>
    drawnIds.has(feature.properties?.zone_id ?? ''),
  );
}
