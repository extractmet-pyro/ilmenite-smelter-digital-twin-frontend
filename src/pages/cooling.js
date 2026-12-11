import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card, plotDiv } from '../components/controls.js';
import { table, okPill } from '../components/tables.js';
import { plot, lineTraces } from '../components/charts.js';
import { every, cleanup } from '../utils/page.js';

const C = cleanup();
export default {
  title: '15 · Cooling circuits',
  subtitle: 'Q = ṁ·cp·(T_out − T_in) per circuit with transport delay and sensor noise; inlet/outlet flow mismatch and low-flow diagnostics. Cooling and water-ingress protection are independent plant functions; invalid cooling inhibits all advice.',
  async render(el) {
    const st0 = h('div'); const p1 = plotDiv(); const p2 = plotDiv(); const t = h('div');
    el.append(st0, h('div', { class: 'grid g2' }, card('Heat duty per circuit (kW)', p1), card('Outlet temperature per circuit (°C)', p2), card('Circuit table', t, { cls: 'spanall' })));
    const refresh = async () => {
      const st = await E.state(); const c = st.cooling;
      if (!c || !c.names) { clear(st0).append(h('p', { class: 'muted' }, 'No cooling data yet - step the simulation.')); return; }
      clear(st0).append(h('div', { class: 'row', style: 'margin-bottom:8px' }, okPill(c.cooling_valid, c.cooling_valid ? 'COOLING VALID' : 'COOLING INVALID - ADVICE INHIBITED'), ...c.alarms.map((a) => h('span', { class: 'pill bad' }, `${a.circuit}: ${a.type}`))));
      plot(p1, [{ type: 'bar', x: c.names, y: c.Q_true_W.map((v) => v / 1000), name: 'model duty' }, { type: 'bar', x: c.names, y: c.Q_meas_W.map((v) => v / 1000), name: 'measured (sim. sensors)' }], { barmode: 'group', hovermode: 'closest', yaxis: { title: 'kW' } });
      plot(p2, [{ type: 'scatter', mode: 'markers+lines', x: c.names, y: c.T_out_meas_C, name: 'T_out measured' }, { type: 'scatter', mode: 'lines', x: c.names, y: c.names.map(() => c.T_in_C), name: 'T_in' }], { hovermode: 'closest', yaxis: { title: '°C' } });
      clear(t).append(table(c.names.map((n, i) => ({ n, fi: c.flow_in_kg_s[i], fo: c.flow_out_kg_s[i], ti: c.T_in_C, to: c.T_out_meas_C[i], q: c.Q_meas_W[i] / 1000, qt: c.Q_true_W[i] / 1000 })),
        [{ key: 'n', label: 'Circuit' }, { key: 'fi', label: 'Flow in kg/s', d: 2 }, { key: 'fo', label: 'Flow out kg/s', d: 2 }, { key: 'ti', label: 'T in °C', d: 1 }, { key: 'to', label: 'T out °C', d: 2 }, { key: 'q', label: 'Q meas kW', d: 0 }, { key: 'qt', label: 'Q model kW', d: 0 }]));
    };
    await refresh(); C.add(every(5000, refresh));
  },
  destroy() { C.run(); },
};
