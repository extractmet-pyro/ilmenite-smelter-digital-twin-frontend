import { h, clear } from '../utils/dom.js';

export const NAV = [
  ['Overview', [['dashboard', 'Executive dashboard', 1], ['furnace3d', 'Live 3D furnace', 2], ['schematic', 'Smelter schematic (big picture)', '2b'], ['flowsheet', 'Process flowsheet', 3]]],
  ['Set-up', [['configuration', 'Furnace configuration & capacity', 4], ['materials', 'Raw material manager', 5], ['charge', 'Static model / charge calc', 6]]],
  ['Dynamic simulation', [['simulation', 'Dynamic simulation', 7], ['iosummary', 'Final inputs & outputs', '7b'], ['massBalance', 'Mass balance', 8], ['energyBalance', 'Energy balance & Sankey', 9]]],
  ['Chemistry & properties', [['slagChemistry', 'Slag chemistry & quality', 10], ['metalChemistry', 'Metal chemistry', 11], ['slagProperties', 'Slag properties & maps', 12], ['thermo', 'Thermodynamics & kinetics', '12b']]],
  ['Equipment', [['electrical', 'Electrical / arc analysis', 13], ['freezeLining', 'Freeze-lining monitor', 14], ['cooling', 'Cooling circuits', 15], ['emissions', 'Off-gas & emissions', 16]]],
  ['Intelligence & control', [['machineLearning', 'Machine learning', 17], ['hybridModel', 'Hybrid model & estimator', 18], ['mpc', 'MPC control centre', 19], ['optimization', 'Process optimisation', 20]]],
  ['Operations', [['tapping', 'Tapping management', 21], ['diagnostics', 'Alarms & diagnostics', 22], ['history', 'Historical analysis', 23], ['validation', 'Validation & literature', '23b'], ['settings', 'Help & administration', 24]]],
];

export function renderSidebar(el) {
  clear(el);
  NAV.forEach(([g, items]) => {
    el.append(h('div', { class: 'nav-group' }, g));
    items.forEach(([id, label, n]) => el.append(h('a', { class: 'nav-link', href: `#/${id}`, 'data-id': id }, h('span', { class: 'num' }, n), label)));
  });
}
export function markActive(el, id) { el.querySelectorAll('.nav-link').forEach((a) => a.classList.toggle('active', a.dataset.id === id)); }
