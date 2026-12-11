import { h } from '../utils/dom.js';
import { fmt } from '../utils/format.js';

// cols: [{key, label, d (decimals), fmt(fn), cls}]
export function table(rows, cols, { max = 400, height } = {}) {
  const thead = h('thead', {}, h('tr', {}, cols.map((c) => h('th', {}, c.label || c.key))));
  const tbody = h('tbody', {}, rows.slice(0, max).map((r) => h('tr', {}, cols.map((c) => {
    const v = r[c.key];
    const txt = c.fmt ? c.fmt(v, r) : (typeof v === 'number' ? fmt(v, c.d ?? 2) : (v === null || v === undefined ? '–' : (typeof v === 'object' ? JSON.stringify(v) : String(v))));
    const cell = h('td', { class: typeof v === 'number' ? 'num' : (c.cls || '') });
    if (txt instanceof Node) cell.append(txt); else cell.textContent = txt;
    return cell;
  }))));
  const w = h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, thead, tbody));
  if (height) w.style.maxHeight = height;
  return w;
}
export function kvTable(obj, d = 3, unitMap = {}) {
  return table(Object.entries(obj || {}).map(([k, v]) => ({ k, v, u: unitMap[k] || '' })),
    [{ key: 'k', label: 'Quantity' }, { key: 'v', label: 'Value', d }, { key: 'u', label: 'Unit' }]);
}
export const okPill = (ok, t = ok ? 'OK' : 'OFF-SPEC') => h('span', { class: `pill ${ok ? 'ok' : 'bad'}` }, t);
