// Hash router: deep links work on static hosting without rewrite rules.
import { markActive } from './components/sidebar.js';
import { h, clear } from './utils/dom.js';

const modules = import.meta.glob('./pages/*.js');
let current = null;

export async function route() {
  const id = (location.hash.replace(/^#\/?/, '') || 'dashboard').split('?')[0];
  const main = document.getElementById('page');
  markActive(document.getElementById('sidebar'), id);
  if (current && current.destroy) { try { current.destroy(); } catch (e) { console.error(e); } }
  clear(main).append(h('div', { class: 'loading' }, 'Loading…'));
  const loader = modules[`./pages/${id}.js`];
  if (!loader) { clear(main).append(h('h1', { class: 'page-title' }, 'Page not found'), h('p', {}, id)); return; }
  try {
    const mod = await loader();
    current = mod.default;
    clear(main);
    main.append(h('h1', { class: 'page-title' }, current.title), h('p', { class: 'page-sub' }, current.subtitle || ''));
    const body = h('div', {}); main.append(body);
    await current.render(body);
    main.focus();
  } catch (e) {
    console.error(e);
    clear(main).append(h('h1', { class: 'page-title' }, 'Error'), h('p', { class: 'err' }, String(e.message || e)),
      h('p', { class: 'muted' }, 'Check the backend connection in Help & administration.'));
  }
}
