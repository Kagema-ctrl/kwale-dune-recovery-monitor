/**
 * "Recovery" tab — Fig. 2 plus the Sen's slope table.
 */

import { MINING_START_YEAR, seasonWindowLabel } from '../config/app';
import { recoveryChart, recoverySummary, type RecoveryChartInput } from '../charts/recovery';
import type { AppController } from '../state/controller';
import { recoverySeries, slopeTable, type SlopeRow } from '../state/selectors';
import { formatSlope, formatYear } from '../utils/format';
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

  const render = () => {
    figure.render();
    renderTable();
  };

  const element = el('div', { class: 'tab-panel' }, [
    figure.element,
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
  assumed: '*',
};

function slopeTableElement(rows: SlopeRow[], controller: AppController): HTMLElement {
  const anyInferred = rows.some((row) => row.sinceSource === 'inferred');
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
        text: `${SINCE_MARK[row.sinceSource]}${formatYear(row.sinceYear)}`,
        title:
          row.sinceSource === 'inferred'
            ? 'Inferred from the imagery: the year after this zone’s NDVI minimum'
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
          ? ' ≈ marks a start year inferred from the imagery (the year after the zone’s' +
            ' NDVI minimum) because zones.geojson records no rehabilitation year.'
          : '') +
        (anyAssumed
          ? ` * no recorded or inferred year, so the assumed mining start (${MINING_START_YEAR}) is used.`
          : ''),
    }),
  ]);

  return table;
}
