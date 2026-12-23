// Number/unit formatting (pure functions, unit-tested).
export function fmt(v, d = 2) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  if (typeof v !== "number") return String(v);
  if (!Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  if (a !== 0 && (a < 1e-3 || a >= 1e7)) return v.toExponential(2);
  return v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}
export const fmt0 = (v) => fmt(v, 0);
export const fmt1 = (v) => fmt(v, 1);
export const fmt3 = (v) => fmt(v, 3);
export const k2c = (k) => (k === null || k === undefined ? null : k - 273.15);
export const pct = (v, d = 1) => (v === null || v === undefined ? "—" : fmt(v, d) + " %");
export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
export function statusClass(v, lo, hi, warnBand = 0) {
  if (v === null || v === undefined) return "";
  if ((lo !== null && lo !== undefined && v < lo) || (hi !== null && hi !== undefined && v > hi)) return "alarm";
  if (warnBand > 0 && ((lo != null && v < lo + warnBand) || (hi != null && v > hi - warnBand))) return "warn";
  return "ok";
}
export const SPECIES_LABEL = { H2O_l: "H₂O(l)", H2O_g: "H₂O(g)", Cu2S: "Cu₂S", FeS: "FeS", FeO: "FeO", Fe3O4: "Fe₃O₄",
  SiO2: "SiO₂", Al2O3: "Al₂O₃", CaO: "CaO", MgO: "MgO", Cu2O: "Cu₂O", CuSO4: "CuSO₄", CuFeS2: "CuFeS₂", Cu5FeS4: "Cu₅FeS₄",
  FeS2: "FeS₂", CuS: "CuS", SO2: "SO₂", SO3: "SO₃", S2: "S₂", O2: "O₂", N2: "N₂ (+Ar)", CO2: "CO₂", CH4: "CH₄", CaCO3: "CaCO₃" };
export const lab = (s) => SPECIES_LABEL[s] || s;
