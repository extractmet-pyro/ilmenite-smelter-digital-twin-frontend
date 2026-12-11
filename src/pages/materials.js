import { E } from '../api/endpoints.js';
import { api, apiBase } from '../api/client.js';
import { h, clear, toast } from '../utils/dom.js';
import { card, field, num, select, formValues, plotDiv } from '../components/controls.js';
import { table, okPill } from '../components/tables.js';
import { plot } from '../components/charts.js';
import { fmt } from '../utils/format.js';

const OX = ['TiO2', 'Ti2O3', 'FeO', 'Fe2O3', 'Fe', 'SiO2', 'Al2O3', 'MgO', 'CaO', 'MnO', 'V2O3', 'Cr2O3', 'P2O5', 'ZrO2', 'S'];
export default {
  title: '5 · Raw material manager',
  subtitle: 'Versioned ore / reductant / electrode records with assay reconciliation (no silent normalisation), CSV/XLSX import and export. Industry-X lots are synthetic.',
  async render(el) {
    const list = h('div'); const p1 = plotDiv('tall'); const det = h('div');
    const fileIn = h('input', { type: 'file', accept: '.csv,.xlsx' });
    const imp = h('button', { onclick: async () => {
      if (!fileIn.files[0]) return toast('Choose a file', 'error');
      const fd = new FormData(); fd.append('file', fileIn.files[0]);
      const r = await api('/api/v1/materials/import', { method: 'POST', form: fd });
      toast(`Imported ${r.materials.length} rows; ${r.errors.length} issues`, r.errors.length ? 'error' : 'success'); if (r.errors.length) clear(det).append(h('pre', { class: 'small' }, r.errors.join('\n'))); load();
    } }, 'Import');
    const exp = h('a', { class: 'btn', href: `${apiBase()}/api/v1/materials/export`, download: 'materials.csv' }, 'Export CSV');
    const form = h('div', { class: 'form' }, field('ID', h('input', { name: 'id', value: 'ILM-NEW-05' })), field('Name', h('input', { name: 'name', value: 'New ilmenite lot' })),
      field('Type', select('type', ['ore', 'reductant'], 'ore')), field('Moisture %', num('moisture_pct', 0.5)), field('Price USD/t', num('price_usd_t', 320)),
      ...OX.map((o) => field(`${o} wt%`, num(`c_${o}`, { TiO2: 52, FeO: 26, Fe2O3: 17, SiO2: 1.2, Al2O3: 1, MgO: 0.9, MnO: 1 }[o] ?? 0))),
      field('Fixed C % (reductant)', num('fixed_carbon_pct', 85)), field('Volatiles %', num('volatile_pct', 5)), field('Ash %', num('ash_pct', 9)), field('S %', num('S_pct', 0.5)));
    const save = h('button', { class: 'primary', onclick: async () => {
      const v = formValues(form); const comp = {}; OX.forEach((o) => { if (v[`c_${o}`]) comp[o] = v[`c_${o}`]; delete v[`c_${o}`]; });
      const m = { ...v, composition: v.type === 'ore' ? comp : undefined, ash: v.type === 'reductant' ? { SiO2: 50, Al2O3: 30, CaO: 5, MgO: 2, Fe2O3: 9 } : undefined };
      if (m.type === 'ore') { delete m.fixed_carbon_pct; delete m.volatile_pct; delete m.ash_pct; delete m.S_pct; }
      const r = await E.saveMaterial(m); toast(`Saved ${r.id} v${r.version}`, 'success'); load();
    } }, 'Save material (versioned)');
    el.append(h('div', { class: 'grid g2' }, card('Material database', list, { cls: 'spanall' }), card('Ore chemistry comparison', p1), card('Assay reconciliation / details', det),
      card('Add / edit material', h('div', {}, form, h('div', { class: 'row', style: 'margin-top:8px' }, save)), { cls: 'spanall' }),
      card('Import / export', h('div', { class: 'row' }, fileIn, imp, exp, h('span', { class: 'small muted' }, 'Columns: id,name,type,moisture_pct,price_usd_t,TiO2,FeO,Fe2O3,… (see sample_materials.csv)')), { cls: 'spanall' })));
    async function load() {
      const mats = await E.materials();
      clear(list).append(table(mats.map((m) => ({ ...m, closure: m.reconciliation.reconciled_sum_pct, unrec: m.reconciliation.unreconciled_pct, st: m.reconciliation.status,
        TiO2eq: m.assay_check?.TiO2eq_pct, Fe: m.assay_check?.Fe_from_species_pct, pre: m.assay_check?.prereduction_degree_pct, fc: m.fixed_carbon_pct })),
      [{ key: 'id', label: 'ID' }, { key: 'name', label: 'Name' }, { key: 'type', label: 'Type' }, { key: 'version', label: 'Ver' }, { key: 'TiO2eq', label: 'TiO₂eq %', d: 1 },
        { key: 'Fe', label: 'Fe tot %', d: 1 }, { key: 'pre', label: 'Prered. %', d: 1 }, { key: 'fc', label: 'FC %', d: 1 }, { key: 'moisture_pct', label: 'H₂O %', d: 1 },
        { key: 'closure', label: 'Σ species %', d: 2 }, { key: 'unrec', label: 'Unreconciled %', d: 2 }, { key: 'st', label: 'Status', fmt: (v) => okPill(v === 'ok', v) }, { key: 'price_usd_t', label: 'USD/t', d: 0 }]));
      const ores = mats.filter((m) => m.type === 'ore');
      plot(p1, ['TiO2', 'FeO', 'Fe2O3', 'Fe', 'SiO2', 'MgO', 'MnO', 'Al2O3'].map((o) => ({ type: 'bar', name: o, x: ores.map((m) => m.id), y: ores.map((m) => m.composition[o] || 0) })),
        { barmode: 'stack', yaxis: { title: 'wt %' }, hovermode: 'closest' });
      clear(det).append(table(mats.filter((m) => m.type !== 'ore').map((m) => ({ id: m.id, fc: m.fixed_carbon_pct, vm: m.volatile_pct, ash: m.ash_pct, s: m.S_pct, react: m.reactivity_index, price: m.price_usd_t })),
        [{ key: 'id', label: 'Reductant' }, { key: 'fc', label: 'FC %', d: 1 }, { key: 'vm', label: 'VM %', d: 1 }, { key: 'ash', label: 'Ash %', d: 1 }, { key: 's', label: 'S %', d: 2 }, { key: 'react', label: 'Reactivity', d: 2 }, { key: 'price', label: 'USD/t', d: 0 }]),
      h('p', { class: 'small muted' }, 'Ore assays are converted to species on the dry basis; total Fe/Ti are derived from species (no double counting); differences from 100 % are reported as "unreconciled". CaO, MgO and SiO2 fluxes are not assumed suitable for titania slag.'));
    }
    await load();
  },
};
