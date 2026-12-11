import { E } from '../api/endpoints.js';
import { pollJob } from '../api/client.js';
import { h, clear, toast } from '../utils/dom.js';
import { card, field, num, select, formValues, plotDiv, jobBar } from '../components/controls.js';
import { table } from '../components/tables.js';
import { plot, lineTraces } from '../components/charts.js';
import { every, cleanup } from '../utils/page.js';
import { store } from '../store/store.js';
import { fmt } from '../utils/format.js';

const C = cleanup();
export default {
  title: '7 · Dynamic simulation',
  subtitle: 'Lifecycle control of the backend simulation clock (independent of the browser), speed, single-step, accelerated runs, set-point and disturbance events, scenario library, what-if comparison, sensitivity and checkpoints. Events are abstract simulation events - not plant procedures.',
  async render(el) {
    const info = h('div'); const pA = plotDiv(); const pB = plotDiv(); const pC = plotDiv(); const pD = plotDiv(); const ledger = h('div'); const cmp = plotDiv('tall'); const sens = h('div');
    const speed = h('input', { type: 'range', min: 10, max: 3600, step: 10, value: 60 }); const spLbl = h('span', {}, '60× real time');
    speed.oninput = () => { spLbl.textContent = `${speed.value}× real time`; };
    const jb = jobBar(); const jb2 = jobBar(); const jb3 = jobBar();
    const act = async (a, b = {}) => { const r = await E.lifecycle(a, b); store.set('session', r.session || r); toast(`${a}: ok`, 'success'); refresh(); };
    const evForm = h('div', { class: 'form' }, field('Power scale (×)', num('power_scale', 1.0, { step: 0.01 })), field('Ore feed scale (×)', num('feed_scale', 1.0, { step: 0.01 })),
      field('Reductant scale (×)', num('reductant_scale', 1.0, { step: 0.01 })), field('Current scale (×)', num('current_kA_scale', 1.0, { step: 0.01 })), field('At t (h, blank = now)', num('t_h', '')));
    const scSel = h('select'); const scHours = num('hours', 6);
    const mats = await E.materials(); const oreSel = select('ore_id', mats.filter((m) => m.type === 'ore').map((m) => m.id)); const redSel = select('reductant_id', mats.filter((m) => m.type === 'reductant').map((m) => m.id));
    (await E.scenarios()).forEach((s) => scSel.append(h('option', { value: s.name }, `${s.label}`)));
    el.append(h('div', { class: 'grid g3' },
      card('Lifecycle', h('div', {},
        h('div', { class: 'row' }, h('button', { class: 'good', onclick: () => act('start', { speed: +speed.value }) }, '▶ Start'), h('button', { onclick: () => act('pause') }, '⏸ Pause'),
          h('button', { onclick: () => act('resume', { speed: +speed.value }) }, '⏯ Resume'), h('button', { onclick: () => act('stop') }, '⏹ Stop'), h('button', { class: 'danger', onclick: () => confirm('Reset simulation to initial state?') && act('reset') }, '↺ Reset')),
        h('div', { class: 'row', style: 'margin-top:8px' }, h('label', {}, 'Speed '), speed, spLbl),
        h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { onclick: () => act('step', { n: 1 }) }, 'Single step'), h('button', { onclick: () => act('step', { n: 10, dt_s: 300 }) }, '+50 min'),
          h('button', { onclick: async () => { const j = await E.lifecycle('run', { hours: 6, dt_s: 300 }); await pollJob(j.job_id, jb.update); refresh(); } }, 'Run 6 h (job)'),
          h('button', { onclick: async () => { const j = await E.lifecycle('run', { hours: 24, dt_s: 300 }); await pollJob(j.job_id, jb.update); refresh(); } }, 'Run 24 h (job)')), jb.el,
        h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { onclick: async () => { const r = await E.lifecycle('checkpoint', {}); toast(`Checkpoint ${r.checkpoint}`, 'success'); } }, 'Checkpoint'),
          h('button', { onclick: async () => { const n = prompt('Checkpoint name to restore', 'cp-1'); if (n) await act('restore', { name: n }); } }, 'Restore…')), info)),
      card('Set-point / disturbance events', h('div', {}, evForm, h('div', { class: 'row', style: 'margin-top:8px' },
        h('button', { class: 'primary', onclick: async () => { const v = formValues(evForm); const t = v.t_h; delete v.t_h; await E.event({ kind: 'setpoint', payload: v, t_h: t }); toast('Set-point event scheduled', 'success'); } }, 'Schedule set-point event'),
        h('button', { onclick: () => E.tap('slag').then(() => toast('Slag tap scheduled', 'success')) }, 'Tap slag'), h('button', { onclick: () => E.tap('metal').then(() => toast('Metal tap scheduled', 'success')) }, 'Tap metal')),
        h('div', { class: 'row', style: 'margin-top:8px' }, oreSel, h('button', { onclick: () => E.event({ kind: 'set_material', payload: { ore_id: oreSel.value } }).then(() => toast('Ore change scheduled', 'success')) }, 'Change ore'),
          redSel, h('button', { onclick: () => E.event({ kind: 'set_material', payload: { reductant_id: redSel.value } }).then(() => toast('Reductant change scheduled', 'success')) }, 'Change reductant')))),
      card('Scenario library & what-if', h('div', {}, scSel, h('div', { class: 'row', style: 'margin-top:8px' }, h('label', {}, 'hours'), scHours,
        h('button', { onclick: async () => { await E.scenario({ name: scSel.value }); toast('Scenario events scheduled on the live session', 'success'); } }, 'Inject into live run'),
        h('button', { class: 'primary', onclick: async () => {
          const j = await E.compare({ name: scSel.value, hours: +scHours.value }); const r = await pollJob(j.job_id, jb2.update);
          if (r.status !== 'succeeded') return; const b = r.result.baseline, m = r.result[scSel.value];
          const tr = []; [['TiO2eq', 'TiO₂eq'], ['slag_FeO', 'FeO'], ['superheat_K', 'superheat'], ['lining_mean_m', 'lining (m)']].forEach(([k, n], i) => {
            tr.push({ x: b.t_h, y: b[k], name: `${n} baseline`, line: { dash: 'dot' }, xaxis: 'x', yaxis: `y${i + 1}` }, { x: m.t_h, y: m[k], name: `${n} scenario`, xaxis: 'x', yaxis: `y${i + 1}` }); });
          plot(cmp, tr, { grid: { rows: 4, columns: 1, shared_xaxes: true }, yaxis: { title: 'TiO₂eq' }, yaxis2: { title: 'FeO' }, yaxis3: { title: 'SH K' }, yaxis4: { title: 'δ m' }, xaxis: { title: 't (h)' }, height: 560 });
        } }, 'Compare vs baseline (job)')), jb2.el,
        h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { onclick: async () => {
          const j = await E.sensitivity({ hours: 3, dt_s: 300 }); const r = await pollJob(j.job_id, jb3.update); if (r.status !== 'succeeded') return;
          clear(sens).append(table(r.result.rows, [{ key: 'parameter', label: '+10 % parameter' }, { key: 'd_TiO2eq', label: 'ΔTiO₂eq', d: 3 }, { key: 'd_slag_FeO', label: 'ΔFeO', d: 3 }, { key: 'd_superheat_K', label: 'ΔSH K', d: 2 }, { key: 'd_lining_mean_m', label: 'Δδ m', d: 4 }, { key: 'd_metal_C', label: 'ΔC %', d: 3 }]));
        } }, 'Local sensitivity (job)')), jb3.el, sens))),
    h('div', { class: 'grid g2', style: 'margin-top:12px' }, card('Chemistry trajectory', pA), card('Thermal trajectory', pB), card('Inventories & levels', pC), card('Solver diagnostics', pD),
      card('What-if comparison', cmp, { cls: 'spanall' }), card('Event ledger', ledger, { cls: 'spanall' })));
    async function refresh() {
      const [hi, ev, st] = await Promise.all([E.history('TiO2eq,slag_FeO,slag_Ti2O3,slag_TiO,T_slag_C,T_metal_C,T_burden_C,liquidus_C,slag_t,metal_t,burden_t,carbon_t,h_slag_m,solver_ms,nfev', 600), E.events(), E.state()]);
      const c = hi.columns;
      plot(pA, lineTraces(c, ['TiO2eq', 'slag_FeO', 'slag_Ti2O3', 'slag_TiO'], {}, { slag_FeO: 'y2', slag_Ti2O3: 'y2', slag_TiO: 'y2' }), { yaxis2: { overlaying: 'y', side: 'right', showgrid: false } });
      plot(pB, lineTraces(c, ['T_slag_C', 'liquidus_C', 'T_metal_C', 'T_burden_C']), { yaxis: { title: '°C' } });
      plot(pC, lineTraces(c, ['slag_t', 'metal_t', 'burden_t', 'carbon_t', 'h_slag_m'], {}, { h_slag_m: 'y2', carbon_t: 'y2', burden_t: 'y2' }), { yaxis: { title: 't' }, yaxis2: { overlaying: 'y', side: 'right', title: 't / m', showgrid: false } });
      plot(pD, lineTraces(c, ['solver_ms', 'nfev'], {}, { nfev: 'y2' }), { yaxis: { title: 'wall ms / step' }, yaxis2: { overlaying: 'y', side: 'right', title: 'RHS evals', showgrid: false } });
      clear(ledger).append(table([...ev.ledger].reverse().map((e) => ({ t: e.t_s / 3600, kind: e.kind, src: e.source || '', detail: JSON.stringify(e.payload || e.reason || e.tap_id || '') })),
        [{ key: 't', label: 't (h)', d: 2 }, { key: 'kind', label: 'Event' }, { key: 'src', label: 'Source' }, { key: 'detail', label: 'Detail' }]),
      h('div', { class: 'small muted' }, `Pending: ${ev.pending.map((p) => `${p.kind}@${fmt(p.t_s / 3600, 2)}h`).join(', ') || 'none'}`));
      clear(info).append(h('div', { class: 'small', style: 'margin-top:8px' }, `Session ${st.session.session_id} · ${st.session.running ? 'RUNNING' : 'PAUSED'} at ${st.session.speed}× · t = ${fmt(st.t_h, 2)} h · dt ${st.session.dt_s} s · solver ${st.solver?.method || '-'}${st.session.error ? ` · error: ${st.session.error}` : ''}`));
    }
    await refresh(); C.add(every(4000, refresh));
  },
  destroy() { C.run(); },
};
