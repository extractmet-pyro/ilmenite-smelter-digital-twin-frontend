// Plotly wrappers with a theme-aware engineering template. Charts only render backend-computed data.
import Plotly from 'plotly.js-dist-min';

const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
export const COLORS = ['#ff9f43', '#36c2ff', '#2ecc71', '#e056fd', '#f1c40f', '#ff5c5c', '#1abc9c', '#a29bfe', '#fd79a8', '#c8d0da'];

export function baseLayout(extra = {}) {
  const grid = css('--plot-grid');
  const { xaxis = {}, yaxis = {}, ...rest } = extra;
  return {
    paper_bgcolor: css('--plot-bg'), plot_bgcolor: css('--plot-bg'), font: { color: css('--text'), size: 11 },
    margin: { l: 52, r: 16, t: 28, b: 38 }, colorway: COLORS, hovermode: 'x unified',
    legend: { orientation: 'h', y: -0.22, font: { size: 10 } },
    xaxis: { gridcolor: grid, zerolinecolor: grid, ...xaxis }, yaxis: { gridcolor: grid, zerolinecolor: grid, ...yaxis }, ...rest,
  };
}
export function plot(el, traces, layout = {}, config = {}) {
  if (!el || !el.isConnected) return;
  return Plotly.react(el, traces, baseLayout(layout), { displaylogo: false, responsive: true, ...config });
}
export function purge(el) { try { Plotly.purge(el); } catch { /* ignore */ } }
export function lineTraces(cols, keys, names = {}, yaxis = {}) {
  return keys.filter((k) => cols[k]).map((k) => ({ x: cols.t_h, y: cols[k], name: names[k] || k, mode: 'lines', yaxis: yaxis[k] || 'y', line: { width: 1.8 } }));
}
export { Plotly };
