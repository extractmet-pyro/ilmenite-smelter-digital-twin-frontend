import { h } from '../utils/dom.js';
import { fmt } from '../utils/format.js';

// state: good | warn | bad based on supplied limits (display classification only)
export function kpi(label, value, unit = '', { d = 2, sub = '', lo, hi, warnLo, warnHi } = {}) {
  let cls = 'kpi';
  if (typeof value === 'number') {
    if ((lo !== undefined && value < lo) || (hi !== undefined && value > hi)) cls += ' bad';
    else if ((warnLo !== undefined && value < warnLo) || (warnHi !== undefined && value > warnHi)) cls += ' warn';
    else if (lo !== undefined || hi !== undefined) cls += ' good';
  }
  return h('div', { class: cls }, h('div', { class: 'lbl' }, label), h('div', { class: 'val' }, fmt(value, d), h('span', { class: 'unit' }, unit)), sub ? h('div', { class: 'sub' }, sub) : null);
}
export function kpiRow(items) { return h('div', { class: 'kpis' }, items); }
