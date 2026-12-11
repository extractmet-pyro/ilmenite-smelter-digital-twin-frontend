import { E } from '../api/endpoints.js';
import { h, clear } from '../utils/dom.js';
import { card } from '../components/controls.js';
import { table } from '../components/tables.js';
import { alarmList } from '../components/alarms.js';
import { every, cleanup } from '../utils/page.js';

const C = cleanup();
export default {
  title: '22 · Alarms & diagnostics',
  subtitle: 'Severity, state (ACTIVE_UNACK / ACTIVE_ACK / RTN_UNACK), acknowledgement, history, correlation and root-cause hypotheses - the measured or computed fact is shown separately from the inferred cause. The twin never suppresses alarms or bypasses interlocks.',
  async render(el) {
    const act = h('div'); const corr = h('div'); const hist = h('div'); const cool = h('div'); const solver = h('div');
    el.append(h('div', { class: 'grid g2' }, card('Active alarms', act, { cls: 'spanall' }), card('Correlations', corr), card('Cooling diagnostics', cool), card('Solver / estimator diagnostics', solver), card('Alarm history', hist, { cls: 'spanall' })));
    const refresh = async () => {
      const [a, st] = await Promise.all([E.alarms(), E.state()]);
      clear(act).append(alarmList(a.active, async (tag) => { await E.ack(tag); refresh(); }));
      clear(corr).append(a.correlations.length ? h('ul', {}, a.correlations.map((c) => h('li', {}, c))) : h('div', { class: 'muted' }, 'No correlated alarm groups.'));
      clear(cool).append(a.cooling.length ? table(a.cooling, [{ key: 'circuit', label: 'Circuit' }, { key: 'type', label: 'Type' }]) : h('div', { class: 'muted' }, 'No cooling anomalies. Inject "cooling_water_leak" in Dynamic simulation to test inhibition.'));
      clear(solver).append(table(Object.entries(st.solver || {}).map(([k, v]) => ({ k, v })), [{ key: 'k', label: 'Item' }, { key: 'v', label: 'Value', d: 2 }]), h('div', { class: 'small' }, `State valid: ${st.valid} · quality: ${st.quality} · source: ${st.source}`));
      clear(hist).append(table([...a.history].reverse(), [{ key: 'event', label: 'Event' }, { key: 'tag', label: 'Tag' }, { key: 'severity', label: 'Severity' }, { key: 't_sim_h', label: 't_sim h', d: 2 }, { key: 'message', label: 'Fact' }, { key: 'cause_hypothesis', label: 'Inferred cause' }, { key: 'raised_utc', label: 'Raised (UTC)' }, { key: 'ack_by', label: 'Ack by' }]));
    };
    await refresh(); C.add(every(5000, refresh));
  },
  destroy() { C.run(); },
};
