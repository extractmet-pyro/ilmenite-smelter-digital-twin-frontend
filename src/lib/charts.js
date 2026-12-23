// ECharts helpers with a consistent dark industrial theme (tree-shaken imports).
import * as echarts from "echarts/core";
import { LineChart, BarChart, ScatterChart, SankeyChart, HeatmapChart, PieChart, CustomChart } from "echarts/charts";
import { GridComponent, TooltipComponent, LegendComponent, DataZoomComponent, MarkLineComponent, MarkAreaComponent,
  TitleComponent, VisualMapComponent, ToolboxComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([LineChart, BarChart, ScatterChart, SankeyChart, HeatmapChart, PieChart, CustomChart, GridComponent,
  TooltipComponent, LegendComponent, DataZoomComponent, MarkLineComponent, MarkAreaComponent, TitleComponent,
  VisualMapComponent, ToolboxComponent, CanvasRenderer]);

export const PALETTE = ["#4aa3ff", "#f2a65a", "#3fb950", "#e05d8a", "#a371f7", "#5fd3c6", "#d29922", "#9aa5b1", "#ff7b72", "#79c0ff"];
const AX = { axisLine: { lineStyle: { color: "#3a4653" } }, axisLabel: { color: "#8d9aa7", fontSize: 10 },
  splitLine: { lineStyle: { color: "#202a33" } }, nameTextStyle: { color: "#8d9aa7", fontSize: 10 } };
const charts = new Set();

export function make(el, option) {
  const c = echarts.init(el, null, { renderer: "canvas" });
  c.setOption({ backgroundColor: "transparent", color: PALETTE, textStyle: { color: "#cfd8e1" },
    tooltip: { trigger: "axis", backgroundColor: "#111820", borderColor: "#2b3946", textStyle: { color: "#e6edf3", fontSize: 11 } },
    legend: { textStyle: { color: "#aab6c2", fontSize: 10 }, top: 0, type: "scroll" }, animation: false, ...option });
  charts.add(c);
  return c;
}
export function disposeAll() { charts.forEach((c) => c.dispose()); charts.clear(); }
window.addEventListener("resize", () => charts.forEach((c) => c.resize()));

export function lineOpt({ title, series, yAxes = [{}], xName = "t (h)", xType = "value", zoom = false, legend = true, grid }) {
  return {
    title: title ? { text: title, left: 4, top: 0, textStyle: { color: "#cfd8e1", fontSize: 12, fontWeight: 500 } } : undefined,
    grid: grid || { left: 52, right: yAxes.length > 1 ? 52 : 16, top: title ? 38 : 28, bottom: zoom ? 46 : 26 },
    legend: legend ? { top: title ? 18 : 0, textStyle: { color: "#aab6c2", fontSize: 10 }, type: "scroll" } : { show: false },
    xAxis: { type: xType, name: xName, nameLocation: "end", scale: true, ...AX },
    yAxis: yAxes.map((y, i) => ({ type: "value", scale: true, position: i === 0 ? "left" : "right", ...AX, ...y,
      splitLine: i === 0 ? AX.splitLine : { show: false } })),
    dataZoom: zoom ? [{ type: "inside" }, { type: "slider", height: 14, bottom: 6, textStyle: { color: "#8d9aa7" } }] : [],
    series: series.map((s) => ({ type: "line", showSymbol: false, smooth: false, lineWidth: 1.5, ...s,
      lineStyle: { width: 1.6, ...(s.lineStyle || {}) } })),
  };
}
export function barOpt({ title, cats, series, horizontal = false, stack, yName }) {
  const cat = { type: "category", data: cats, ...AX, axisLabel: { ...AX.axisLabel, interval: 0, rotate: horizontal ? 0 : 30 } };
  const val = { type: "value", name: yName, ...AX };
  return {
    title: title ? { text: title, left: 4, textStyle: { color: "#cfd8e1", fontSize: 12, fontWeight: 500 } } : undefined,
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, backgroundColor: "#111820", borderColor: "#2b3946", textStyle: { color: "#e6edf3" } },
    legend: { top: title ? 18 : 0, textStyle: { color: "#aab6c2", fontSize: 10 }, type: "scroll" },
    grid: { left: horizontal ? 150 : 50, right: 18, top: title ? 40 : 26, bottom: horizontal ? 24 : 70 },
    xAxis: horizontal ? val : cat, yAxis: horizontal ? cat : val,
    series: series.map((s) => ({ type: "bar", stack, barMaxWidth: 28, ...s })),
  };
}
export function axisStyle() { return AX; }
export { echarts };
