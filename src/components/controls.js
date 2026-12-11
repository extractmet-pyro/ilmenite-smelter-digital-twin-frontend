import { h } from '../utils/dom.js';

export function card(title, body, { tag, cls = '' } = {}) {
  return h('section', { class: `card ${cls}` }, h('h3', {}, title, tag ? h('span', { class: 'tag pill' }, tag) : null), body);
}
export const plotDiv = (cls = '') => h('div', { class: `plot ${cls}` });
export function field(label, input) { return h('div', { class: 'f' }, h('label', {}, label), input); }
export function num(name, value, { step = 'any', min, max } = {}) { return h('input', { type: 'number', name, value, step, min, max }); }
export function select(name, options, value) {
  return h('select', { name }, options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v, selected: v === value }, l); }));
}
export function formValues(root) {
  const out = {};
  root.querySelectorAll('input,select').forEach((el) => {
    if (!el.name) return;
    if (el.type === 'checkbox') out[el.name] = el.checked;
    else if (el.type === 'number' || el.type === 'range') { if (el.value !== '') out[el.name] = Number(el.value); }
    else out[el.name] = el.value;
  });
  return out;
}
export function jobBar() {
  const bar = h('div', { class: 'progress', style: 'display:none' }, h('div', { style: 'width:0%' }));
  const msg = h('span', { class: 'small muted' });
  return { el: h('div', {}, bar, msg), update(j) { bar.style.display = 'block'; bar.firstChild.style.width = `${(j.progress || 0) * 100}%`; msg.textContent = ` ${j.kind} - ${j.status} ${j.message || ''}`; } };
}
