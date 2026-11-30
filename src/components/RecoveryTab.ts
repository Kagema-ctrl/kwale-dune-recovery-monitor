/**
 * "Recovery" tab — Fig. 2 plus the Sen's slope table.
 */

import { MINING_START_YEAR, seasonWindowLabel } from '../config/app';
import { recoveryChart, recoverySummary, type RecoveryChartInput } from '../charts/recovery';
import type { AppController } from '../state/controller';
import {
  baselineSeries,
  minedZones,
  ratiosForYear,
  recoverySeries,
  slopeTable,
  type SlopeRow,
} from '../state/selectors';
import { formatRatio, formatSlope, formatYear } from '../utils/format';
import { el, replace, swatch } from '../ui/dom';
import { createFigure } from './figure';

export function RecoveryTab(controller: AppController): {
  element: HTMLElement;
  render: () => void;
} {
  const input = (width: number): RecoveryChartInput => {
    const state = controller.state;
    return {
      points: recoverySeries(state),
      selectedYear: state.year,
      selectedZoneId: state.selectedZoneId,
      width,
    };
  };

  const figure = createFigure({
    plot: (width) => {
      const data = input(width);
      return data.points.length === 0 ? null : recoveryChart(data);
    },
    summary: () => recoverySummary(input(360)),
    caption: () => ({
      number: 'Fig. 2.',
      text:
        `Recovery ratio per mined zone, ${controller.state.index} zone mean divided by the mean of the ` +
        `reference forests in the same year, dry season (${seasonWindowLabel()}), Landsat 30 m. ` +
        'Dashed line at 1.0: reference level.',
    }),
    emptyMessage: () =>
      controller.state.seriesStatus === 'loading'
        ? 'Computing the series in Earth Engine…'
        : 'The recovery ratio needs at least one mined zone and one reference forest. ' +
          'Gongoni Forest and Buda Forest are still pending, so no ratio can be computed yet.',
  });

  const baselineFigure = createFigure({
    plot: (width) => {
      const points = baselineSeries(controller.state);
      return points.length === 0
        ? null
        : recoveryChart({
            points,
            selectedYear: controller.state.year,
            selectedZoneId: controller.state.selectedZoneId,
            width,
            yLabel: 'Baseline ratio (zone ÷ own pre-mining mean)',
            referenceLabel: 'pre-mining level',
          });
    },
    summary: () =>
      summariseBaseline(baselineSeries(controller.state), controller.state.year),
    caption: () => {
      const years = controller.state.meta?.baseline?.years;
      const window = years ? `${years[0]}–${years[1]}` : 'the pre-mining window';
      return {
        number: 'Fig. 3.',
        text:
          `Baseline ratio per mined zone: ${controller.state.index} zone mean divided by that ` +
          `zone's own mean over good-quality years in ${window}, before mining. ` +
          'Dashed line at 1.0: the zone’s pre-mining level. ' +
          'Fig. 2 asks whether a zone matches natural forest; this asks whether it has ' +
          'returned to what it was. The dune blocks were never closed-canopy forest, so the ' +
          'two answers differ and the forest ratio is the stricter of the pair.',
      };
    },
    emptyMessage: () =>
      controller.state.meta?.baseline
        ? 'No mined zone has a usable pre-mining mean, so no baseline ratio can be computed.'
        : 'The engine has not published baseline means yet; re-run engine/update_indices.py.',
  });

  const comparisonHost = el('div', { class: 'table-scroll' });
  const tableHost = el('div', { class: 'table-scroll' });

  const renderTable = () => {
    const rows = slopeTable(controller.state);
    if (rows.length === 0) {
      replace(tableHost, [
        el('p', {
          class: 'empty-state',
          text: 'No mined zone boundary is available, so no trend can be estimated.',
        }),
      ]);
      return;
    }
    replace(tableHost, [slopeTableElement(rows, controller)]);
  };

  const renderComparison = () => {
    const state = controller.state;
    const zones = minedZones(state);
    if (zones.length === 0) {
      replace(comparisonHost, []);
      return;
    }

    const body = el('tbody');
    for (const zone of zones) {
      const { reference, baseline } = ratiosForYear(state, zone.id, state.year);
      const tr = el('tr', {
        class: state.selectedZoneId === zone.id ? 'is-selected' : '',
      });
      tr.append(
        el('td', {}, [swatch(zone.color), zone.name]),
        el('td', { class: 'numeric', text: formatRatio(reference) }),
        el('td', { class: 'numeric', text: formatRatio(baseline) }),
      );
      body.appendChild(tr);
    }

    replace(comparisonHost, [
      el('table', {}, [
        el('thead', {}, [
          el('tr', {}, [
            el('th', { scope: 'col', text: 'Zone' }),
            el('th', { scope: 'col', class: 'numeric', text: 'vs forest' }),
            el('th', { scope: 'col', class: 'numeric', text: 'vs baseline' }),
          ]),
        ]),
        body,
        el('caption', {
          text:
            `Both recovery measures for ${state.index} in ${state.year}. ` +
            '"vs forest" is Fig. 2, against the reference forests; "vs baseline" is Fig. 3, ' +
            'against the zone’s own pre-mining mean. A zone can sit well below 1.0 ' +
            'against the forests while being at or near 1.0 against its own baseline.',
        }),
      ]),
    ]);
  };

  const render = () => {
    figure.render();
    baselineFigure.render();
    renderComparison();
    renderTable();
  };

  const element = el('div', { class: 'tab-panel' }, [
    figure.element,
    baselineFigure.element,
    el('div', { class: 'figure' }, [
      el('span', { class: 'label', text: 'Both measures, selected year' }),
      comparisonHost,
    ]),
    el('div', { class: 'figure' }, [
      el('span', { class: 'label', text: "Sen's slope since rehabilitation" }),
      tableHost,
    ]),
  ]);

  return { element, render };
}

const SINCE_MARK: Record<SlopeRow['sinceSource'], string> = {
  recorded: '',
  inferred: '≈',   // approximately: inferred from the imagery
  undetected: '',
  assumed: '*',
};

function summariseBaseline(points: ReturnType<typeof baselineSeries>, year: number): string {
  if (points.length === 0) return 'Fig. 3 has no data: no pre-mining baseline is available.';
  const byZone = new Map<string, typeof points>();
  for (const p of points) {
    const list = byZone.get(p.zoneId) ?? [];
    list.push(p);
    byZone.set(p.zoneId, list);
  }
  const parts: string[] = [];
  for (const [, series] of byZone) {
    const atYear = series.find((p) => p.year === year);
    const latest = [...series].reverse().find((p) => p.ratio !== null);
    if (!latest) continue;
    parts.push(
      `${latest.zoneName}: ${formatRatio(latest.ratio)} of its pre-mining mean in ${latest.year}` +
        (atYear ? `, ${formatRatio(atYear.ratio)} in the selected year ${year}` : ''),
    );
  }
  return `Fig. 3. Baseline recovery ratio, where 1.0 is the zone's own pre-mining level. ${parts.join('. ')}.`;
}

function slopeTableElement(rows: SlopeRow[], controller: AppController): HTMLElement {
  const anyInferred = rows.some((row) => row.sinceSource === 'inferred');
  const anyUndetected = rows.some((row) => row.sinceSource === 'undetected');
  const anyAssumed = rows.some((row) => row.sinceSource === 'assumed');
  const index = controller.state.index;

  const body = el('tbody');
  for (const row of rows) {
    const tr = el('tr', {
      class: controller.state.selectedZoneId === row.zoneId ? 'is-selected' : '',
    });
    tr.append(
      el('td', {}, [swatch(row.color), row.zoneName]),
      el('td', {
        class: 'numeric',
        text:
          row.sinceSource === 'undetected'
            ? `${formatYear(row.sinceYear)}†`
            : `${SINCE_MARK[row.sinceSource]}${formatYear(row.sinceYear)}`,
        title:
          row.sinceSource === 'inferred'
            ? 'Inferred from the imagery: first year of sustained recovery'
            : row.sinceSource === 'undetected'
              ? 'No sustained recovery detected yet; the trend runs from the assumed mining start'
              : row.sinceSource === 'assumed'
              ? 'No recorded or inferred year; the assumed mining start is used'
              : 'Recorded in zones.geojson',
      }),
      el('td', { class: 'numeric', text: formatSlope(row.slope) }),
      el('td', { class: 'numeric', text: String(row.n) }),
    );
    body.appendChild(tr);
  }

  const table = el('table', {}, [
    el('thead', {}, [
      el('tr', {}, [
        el('th', { scope: 'col', text: 'Zone' }),
        el('th', { scope: 'col', class: 'numeric', text: 'Since' }),
        el('th', { scope: 'col', class: 'numeric', text: `Δ ${index} / yr` }),
        el('th', { scope: 'col', class: 'numeric', text: 'n' }),
      ]),
    ]),
    body,
    el('caption', {
      text:
        `Sen's slope of mean ${index} per year, computed from each zone's rehabilitation year onwards; ` +
        'n is the number of years with valid data.' +
        (anyInferred
          ? ' ≈ marks a start year inferred from the imagery (the first year of sustained' +
            ' recovery) because zones.geojson records no rehabilitation year.'
          : '') +
        (anyUndetected
          ? ` † no sustained recovery detected yet, so the trend runs from the assumed` +
            ` mining start (${MINING_START_YEAR}) and is a disturbance trend, not a recovery rate.`
          : '') +
        (anyAssumed
          ? ` * no recorded or inferred year, so the assumed mining start (${MINING_START_YEAR}) is used.`
          : ''),
    }),
  ]);

  return table;
}
