import { E } from '../api/endpoints.js';
import { h, clear, toast } from '../utils/dom.js';
import { card, field, num, select, formValues } from '../components/controls.js';
import { table } from '../components/tables.js';
import { store } from '../store/store.js';

export default {
  title: '4 · Furnace configuration & capacity',
  subtitle: 'Choose a capacity preset (pilot 3 MW … large 40 MW) or edit geometry, refractory, electrical and operating parameters. Applying creates a new isolated simulation session (audited). Demo values are synthetic, not OEM limits.',
  async render(el) {
    const [cfg, fur, mats] = await Promise.all([E.config(), E.furnaces(), E.materials()]);
    const f = cfg.furnace, op = cfg.operation, el_ = cfg.electrical;
    const ores = mats.filter((m) => m.type === 'ore').map((m) => [m.id, `${m.id} · ${m.name}`]);
    const reds = mats.filter((m) => m.type === 'reductant').map((m) => [m.id, `${m.id} · ${m.name}`]);
    const presetSel = select('preset', fur.presets.map((p) => [p.id, `${p.label}`]), cfg.preset);
    const geom = h('div', { class: 'form' },
      field('Inner diameter (m)', num('furnace.inner_diameter_m', f.inner_diameter_m, { min: 1.5, max: 16, step: 0.1 })),
      field('Wall height (m)', num('furnace.wall_height_m', f.wall_height_m, { min: 1.5, max: 8, step: 0.1 })),
      field('Refractory material', select('furnace.refractory.material', ['magnesia', 'magnesia_carbon', 'high_alumina', 'graphite'], f.refractory.material)),
      field('Refractory thickness (m)', num('furnace.refractory.thickness_m', f.refractory.thickness_m, { min: 0.1, max: 1.0, step: 0.01 })),
      field('Initial freeze lining (m)', num('furnace.freeze_lining.initial_m', f.freeze_lining.initial_m, { min: 0.02, max: 0.4, step: 0.01 })),
      field('Solid slag k (W/m/K)', num('furnace.freeze_lining.k_W_mK', f.freeze_lining.k_W_mK, { min: 0.5, max: 6, step: 0.1 })),
      field('Bath-side h (W/m²/K)', num('furnace.freeze_lining.h_slag_W_m2K', f.freeze_lining.h_slag_W_m2K, { min: 100, max: 2000, step: 10 })),
      field('Electrode diameter (m)', num('furnace.electrode.diameter_m', f.electrode.diameter_m, { min: 0.2, max: 1.2, step: 0.01 })),
      field('Slag taphole height (m)', num('furnace.slag_taphole_height_m', f.slag_taphole_height_m, { min: 0.1, max: 2.5, step: 0.01 })),
      field('Metal taphole height (m)', num('furnace.metal_taphole_height_m', f.metal_taphole_height_m, { min: 0.0, max: 1.0, step: 0.01 })),
      field('Number of wall sectors', num('furnace.n_sectors', f.n_sectors, { min: 4, max: 24, step: 1 })));
    const elec = h('div', { class: 'form' },
      field('Furnace mode', select('electrical.mode', [['open_dc_arc', 'Open DC (plasma) arc'], ['submerged_dc_arc', 'Submerged DC arc / resistive'], ['plasma_torch', 'Transferred plasma torch']], el_.mode)),
      field('Max power (MW)', num('electrical.P_max_MW', el_.P_max_MW, { min: 1, max: 80 })), field('Max current (kA)', num('electrical.I_max_kA', el_.I_max_kA, { min: 5, max: 150 })),
      field('Arc E (V/mm)', num('electrical.arc_E_V_per_mm', el_.arc_E_V_per_mm, { min: 0.5, max: 2.5, step: 0.05 })), field('Arc V0 (V)', num('electrical.arc_V0', el_.arc_V0, { min: 10, max: 120 })),
      field('Rectifier efficiency', num('electrical.rectifier_efficiency', el_.rectifier_efficiency, { min: 0.9, max: 1, step: 0.001 })));
    const oper = h('div', { class: 'form' },
      field('DC power set-point (MW)', num('operation.power_MW', op.power_MW, { min: 0.5, max: 80, step: 0.1 })), field('Current set-point (kA)', num('operation.current_kA', op.current_kA, { min: 2, max: 150, step: 0.5 })),
      field('Ore feed (t/h)', num('operation.ore_feed_t_h', op.ore_feed_t_h, { min: 0.5, max: 80, step: 0.1 })), field('Reductant feed (t/h)', num('operation.reductant_feed_t_h', op.reductant_feed_t_h, { min: 0.05, max: 10, step: 0.01 })),
      field('Ore', select('operation.ore_id', ores, op.ore_id)), field('Reductant', select('operation.reductant_id', reds, op.reductant_id)),
      field('Feed temperature (°C, preheat)', num('operation.feed_T_C', op.feed_T_C, { min: 0, max: 1000 })), field('Air ingress (kg/s)', num('operation.air_ingress_kg_s', op.air_ingress_kg_s, { min: 0, max: 5, step: 0.05 })),
      field('Slag tap interval (h)', num('operation.slag_tap_interval_h', op.slag_tap_interval_h, { min: 0.5, max: 12, step: 0.1 })), field('Metal tap interval (h)', num('operation.metal_tap_interval_h', op.metal_tap_interval_h, { min: 0.5, max: 24, step: 0.1 })),
      field('Dust fraction', num('operation.dust_fraction', op.dust_fraction, { min: 0, max: 0.1, step: 0.001 })));
    const status = h('div', { class: 'small muted' });
    const apply = async (usePresetOnly) => {
      const v = formValues(document.getElementById('cfg-forms'));
      const overrides = {};
      if (!usePresetOnly) Object.entries(v).forEach(([k, val]) => { const parts = k.split('.'); let o = overrides; parts.slice(0, -1).forEach((p) => { o[p] = o[p] || {}; o = o[p]; }); o[parts.at(-1)] = val; });
      const r = await E.putConfig({ preset: presetSel.value, overrides, recreate: true });
      store.set('sessionId', r.session.session_id); store.set('session', r.session);
      toast(`New session ${r.session.session_id} created (${presetSel.value}).`, 'success'); status.textContent = `Replaced ${r.replaced}. Reloading…`; setTimeout(() => location.reload(), 600);
    };
    el.append(h('div', { class: 'grid g2' },
      card('Capacity preset', h('div', {}, h('div', { class: 'row' }, presetSel, h('button', { class: 'primary', onclick: () => apply(true) }, 'Load preset')),
        table(fur.presets.map((p) => ({ id: p.id, label: p.label, D: p.config.inner_diameter_m, P: p.config.power_MW, ore: p.config.ore_t_h })),
          [{ key: 'id', label: 'Preset' }, { key: 'D', label: 'ID (m)', d: 1 }, { key: 'P', label: 'Power (MW)', d: 1 }, { key: 'ore', label: 'Ore (t/h)', d: 1 }]))),
      card('Current limits & constraints (demo values)', table([
        { k: 'Max DC power', v: el_.P_max_MW, u: 'MW' }, { k: 'Max current', v: el_.I_max_kA, u: 'kA' }, { k: 'Max voltage', v: el_.V_max, u: 'V' },
        { k: 'MPC input min [P, ore, red]', v: cfg.control.u_min.join(' / '), u: '' }, { k: 'MPC input max', v: cfg.control.u_max.join(' / '), u: '' },
        { k: 'Superheat soft band', v: `${cfg.control.superheat_min_K} … ${cfg.control.superheat_max_K}`, u: 'K' }, { k: 'Lining band', v: `${cfg.control.delta_min_m} … ${cfg.control.delta_max_m}`, u: 'm' },
      ], [{ key: 'k', label: 'Limit' }, { key: 'v', label: 'Value' }, { key: 'u', label: 'Unit' }]))),
    h('div', { id: 'cfg-forms', class: 'grid', style: 'margin-top:12px' }, card('Geometry, refractory & freeze lining', geom), card('Electrical / furnace mode', elec), card('Operating parameters', oper)),
    h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'primary', onclick: () => apply(false) }, 'Apply configuration (new session)'), status));
  },
};
