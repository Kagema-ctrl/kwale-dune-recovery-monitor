/**
 * "Trends" tab — Fig. 1, mean index per zone over time.
 */

import { seasonWindowLabel } from '../config/app';
import { trendsChart, trendsSummary, type TrendsChartInput } from '../charts/trends';
import type { AppController } from '../state/controller';
import { drawnZones, referenceBand, trendSeries } from '../state/selectors';
import { el, replace, swatch } from '../ui/dom';
import { createFigure } from './figure';

export function TrendsTab(controller: AppController): { element: HTMLElement; render: () => void } {
  const legend = el('div', { class: 'plot-legend' });

  const input = (width: number): TrendsChartInput => {
    const state = controller.state;
    return {
      index: state.index,
      points: trendSeries(state),
      band: referenceBand(state),
      selectedYear: state.year,
      selectedZoneId: state.selectedZoneId,
      width,
    };
  };

  const figure = createFigure({
    plot: (width) => {
      const data = input(width);
      return data.points.length === 0 ? null : trendsChart(data);
    },
    summary: () => trendsSummary(input(360)),
    caption: () => ({
      number: 'Fig. 1.',
      text:
        `Mean ${controller.state.index} per zone, dry season (${seasonWindowLabel()}), ` +
        'Landsat 30 m. Reference forests are shown as a shaded min–max band with a mean line. ' +
        `Vertical rule: selected year (${controller.state.year}). ` +
        'Ringed points mark years with under 70 % valid pixels.',
    }),
    emptyMessage: () =>
      controller.state.seriesStatus === 'loading'
        ? 'Computing the series in Earth Engine…'
        : controller.state.seriesStatus === 'error'
          ? `Series unavailable: ${controller.state.seriesError ?? 'request failed'}`
          : 'No zone boundary has been delivered yet, so there is nothing to plot. Pending zones are listed in the control rail.',
  });

  const renderLegend = () => {
    const zones = drawnZones(controller.state);
    replace(
      legend,
      zones.length === 0
        ? [el('span', { class: 'key', text: 'No zones drawn' })]
        : zones.map((zone) =>
            el('span', { class: 'key' }, [swatch(zone.color), `${zone.name} (${zone.type})`]),
          ),
    );
  };

  const render = () => {
    renderLegend();
    figure.render();
  };

  const element = el('div', { class: 'tab-panel' }, [legend, figure.element]);
  return { element, render };
}
