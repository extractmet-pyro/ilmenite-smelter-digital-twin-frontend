import { E } from '../api/endpoints.js';
import { h } from '../utils/dom.js';
import { card } from '../components/controls.js';
import { table } from '../components/tables.js';

export default {
  title: '23b · Validation against open literature',
  subtitle: 'Tentative literature data used for plausibility validation of the static and dynamic models (plant identities anonymised as Industry-X). Plant calibration and validation remain pending.',
  async render(el) {
    const r = await E.literature();
    el.append(card('Model vs literature', table(r.comparison, [{ key: 'metric', label: 'Metric' }, { key: 'literature', label: 'Literature' }, { key: 'static_model', label: 'Static model', d: 2 }, { key: 'dynamic_model', label: 'Dynamic model (now)', d: 2 }])),
      h('div', { style: 'height:12px' }), card('Reference data and sources', table(r.references, [{ key: 'quantity', label: 'Quantity' }, { key: 'value', label: 'Value' }, { key: 'source', label: 'Source' }, { key: 'model_check', label: 'Model check' }], { height: '600px' })),
      h('p', { class: 'small muted' }, r.status));
  },
};
