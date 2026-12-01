/**
 * A chart in the analysis panel: the plot, an interactive legend, a numbered
 * caption, a screen-reader summary and an Enlarge button.
 *
 * Takes a ChartSpec, so every chart in the app gets the same behaviour and a
 * new chart needs no new wiring.
 */

import type { AppController } from '../state/controller';
import {
  applyLowQualityMode,
  visibleSeries,
  type ChartRenderOptions,
  type ChartSpec,
} from '../charts/chartSpec';
import { attachInteraction, type Interaction } from '../charts/interaction';
import { el, replace } from '../ui/dom';
import { openChartModal } from './ChartModal';

export interface ChartFrameHandle {
  element: HTMLElement;
  render(): void;
}

export function createChartFrame(
  controller: AppController,
  spec: ChartSpec,
): ChartFrameHandle {
  const legend = el('div', { class: 'plot-legend', role: 'group', 'aria-label': 'Zones shown' });
  const plotHost = el('div', {
    class: 'figure-plot chart-interactive',
    tabindex: '0',
    role: 'application',
    'aria-label': `${spec.title}. Use arrow keys to move between years, Enter to select one.`,
  });
  const captionEl = el('figcaption', { class: 'figure-caption' });
  const summaryEl = el('p', { class: 'figure-summary' });

  const enlargeButton = el('button', {
    type: 'button',
    class: 'chart-enlarge',
    'aria-label': `Enlarge ${spec.title}`,
    title: 'Enlarge',
    // A plain glyph rather than an icon font: nothing else here needs one.
    text: '⤢',
  });

  let interaction: Interaction | null = null;

  function options(): ChartRenderOptions {
    const state = controller.state;
    return {
      width: Math.max(260, plotHost.clientWidth || 360),
      hidden: state.hiddenZoneIds,
      emphasis: state.hoveredZoneId ?? state.selectedZoneId,
      yearRange: null,
      lowQualityMode: 'ring',
      index: state.index,
      selectedYear: state.year,
    };
  }

  function renderLegend(opts: ChartRenderOptions): void {
    const all = spec.series({ ...opts, hidden: new Set<string>() });
    if (all.length === 0) {
      replace(legend, [el('span', { class: 'key', text: 'No zones drawn' })]);
      return;
    }

    replace(
      legend,
      all.map((series) => {
        const hidden = opts.hidden.has(series.zoneId);
        const button = el('button', {
          type: 'button',
          class: `key key-toggle${hidden ? ' is-off' : ''}`,
          'aria-pressed': String(!hidden),
          title: 'Click to show or hide. Alt-click to show only this zone.',
        });
        button.append(
          el('span', {
            class: 'swatch-inline',
            style: `background:${hidden ? 'transparent' : series.color};border-color:${series.color}`,
          }),
          `${series.label} (${series.type})`,
        );
        button.addEventListener('click', (event) => {
          if (event.altKey) {
            controller.showOnlyZone(
              series.zoneId,
              all.map((s) => s.zoneId),
            );
          } else {
            controller.toggleZoneHidden(series.zoneId);
          }
        });
        button.addEventListener('pointerenter', () => controller.setHoveredZone(series.zoneId));
        button.addEventListener('pointerleave', () => controller.setHoveredZone(null));
        return button;
      }),
    );
  }

  function render(): void {
    const opts = options();
    interaction?.destroy();
    interaction = null;

    renderLegend(opts);

    const plot = spec.render(opts);
    if (!plot) {
      replace(plotHost, [el('p', { class: 'empty-state', text: spec.emptyMessage(opts) })]);
      captionEl.textContent = '';
      summaryEl.textContent = '';
      return;
    }

    replace(plotHost, [plot]);

    const series = applyLowQualityMode(visibleSeries(spec, opts), opts.lowQualityMode);
    interaction = attachInteraction({
      plot,
      container: plotHost,
      series,
      valueLabel: spec.valueLabel(opts),
      selectedYear: opts.selectedYear,
      onPickYear: (year) => controller.setYear(year),
      onHoverZone: (zoneId) => controller.setHoveredZone(zoneId),
    });

    replace(captionEl, [el('b', { text: `${spec.figureNumber} ` }), spec.caption(opts)]);
    summaryEl.textContent = spec.summary(opts);
  }

  enlargeButton.addEventListener('click', () =>
    openChartModal(controller, spec, enlargeButton),
  );

  // Clicking the chart's background opens the enlarged view as well, but not
  // a click on the plot itself, which picks a year.
  const element = el('figure', { class: 'figure chart-figure' }, [
    el('div', { class: 'chart-head' }, [legend, enlargeButton]),
    plotHost,
    captionEl,
    summaryEl,
  ]);
  element.addEventListener('dblclick', () => openChartModal(controller, spec, enlargeButton));

  return { element, render };
}
