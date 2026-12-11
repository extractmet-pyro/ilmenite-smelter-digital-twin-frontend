// Number / unit formatting (locale-aware) - display only, no physics here.
export const fmt = (v, d = 2) => (v === null || v === undefined || Number.isNaN(v)) ? '–'
  : (typeof v === 'number' ? v.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }) : String(v));
export const pct = (v, d = 1) => `${fmt(v, d)} %`;
export const simTime = (h) => { if (h == null) return '–'; const d = Math.floor(h / 24); const hh = Math.floor(h % 24); const mm = Math.floor((h * 60) % 60);
  return `${d > 0 ? d + 'd ' : ''}${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };
export const ago = (ts) => { if (!ts) return '–'; const s = (Date.now() - ts) / 1000; return s < 60 ? `${s.toFixed(0)} s ago` : `${(s / 60).toFixed(1)} min ago`; };
export const titleCase = (s) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
export const sortEntries = (o) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]);
