/**
 * Year selector: a range slider with previous/next buttons, the season window
 * label, and a data-quality flag when the selected year is thin.
 *
 * The slider is a native <input type="range">, so arrow keys, Home/End and
 * Page Up/Down work without extra code.
 */

import { YEARS, seasonLabel } from '../config/app';
import type { AppController } from '../state/controller';
import { isLowQuality, statRow, drawnZoneIds } from '../state/selectors';
import { el } from '../ui/dom';

export function YearSelector(controller: AppController): HTMLElement {
  const first = YEARS[0];
  const last = YEARS[YEARS.length - 1];

  const slider = el('input', {
    type: 'range',
    min: String(first),
    max: String(last),
    step: '1',
    value: String(controller.state.year),
    id: 'year-slider',
    'aria-label': 'Analysis year',
  }) as HTMLInputElement;

  const prev = el('button', {
    type: 'button',
    'aria-label': 'Previous year',
    title: 'Previous year',
    text: '‹',
  });
  const next = el('button', {
    type: 'button',
    'aria-label': 'Next year',
    title: 'Next year',
    text: '›',
  });

  const value = el('span', {
    class: 'year-value',
    'aria-live': 'polite',
    text: String(controller.state.year),
  });
  const season = el('span', { class: 'season-window', text: seasonLabel(controller.state.year) });
  const flag = el('span', {
    class: 'quality-flag',
    text: 'Low data quality',
    title: 'Fewer than 70 % of pixels were valid in at least one zone this year',
  });
  flag.hidden = true;

  slider.addEventListener('input', () => controller.setYear(Number(slider.value)));
  prev.addEventListener('click', () => controller.stepYear(-1));
  next.addEventListener('click', () => controller.stepYear(1));

  const sync = () => {
    const state = controller.state;
    slider.value = String(state.year);
    value.textContent = String(state.year);
    season.textContent = seasonLabel(state.year);
    prev.disabled = state.year <= first;
    next.disabled = state.year >= last;

    const anyLow = drawnZoneIds(state).some((zoneId) =>
      isLowQuality(statRow(state.statsRows, zoneId, state.year)),
    );
    flag.hidden = !anyLow;
  };

  controller.store.watch((s) => s.year, sync);
  controller.store.watch((s) => s.statsRows, sync);
  controller.store.watch((s) => s.zoneFeatures, sync);
  sync();

  return el('div', { class: 'rail-block' }, [
    el('span', { class: 'label', text: 'Year' }),
    el('div', { class: 'year-row' }, [prev, value, next]),
    slider,
    el('div', { class: 'year-row' }, [season]),
    flag,
  ]);
}
