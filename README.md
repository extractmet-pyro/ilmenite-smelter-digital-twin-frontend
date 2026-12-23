# ILMENITE-SMELT AI — Frontend (operator desk)

HTML5 / CSS3 / JavaScript ES modules + **Three.js** (3D furnace) + **Plotly.js** (engineering charts), built with **Vite**. Hash-based routing (deep links work on any static host). No physics is duplicated in the browser: every value is rendered from the versioned backend API (`/api/v1`) and WebSocket telemetry (`/ws/v1/telemetry`, polling fallback).

## Pages (28)

1 Executive dashboard · 2 Live 3D furnace · 2b Smelter schematic (big picture) · 3 Process flowsheet · 4 Furnace configuration & capacity (3/15/30/40 MW presets, editable geometry) · 5 Raw material manager · 6 Static model / charge calculation · 7 Dynamic simulation · 7b Final inputs & outputs · 8 Mass balance · 9 Energy balance & Sankey · 10 Slag chemistry & quality · 11 Metal chemistry · 12 Slag properties & maps · 12b Thermodynamics & kinetics · 13 Electrical / arc · 14 Freeze-lining monitor · 15 Cooling · 16 Off-gas & emissions · 17 Machine learning · 18 Hybrid model & estimator · 19 MPC control centre · 20 Process optimisation · 21 Tapping · 22 Alarms & diagnostics · 23 Historical analysis · 23b Validation & literature · 24 Help & administration.

## Local development

```bash
npm ci
cp .env.example .env          # VITE_API_BASE_URL=http://localhost:8000
npm run dev                   # http://localhost:5173
npm test                      # unit tests (node:test)
npm run build                 # production build in ./dist
npx vite preview --port 4173  # serve the build
python tests/e2e_smoke.py     # Playwright smoke over all 28 pages (backend must be running)
```

The backend URL can also be changed at run time in *Help & administration* (stored in the browser).

## Deploy on Render (static site)

`render.yaml`: build `npm ci && npm run build`, publish `./dist`, set `VITE_API_BASE_URL` to the backend HTTPS URL, then rebuild. `VITE_*` variables are public — never place secrets in them.

## 3D model notes

Procedural geometry (no external assets). Geometry comes from `/api/v1/config`; bath levels, electrode position, arc length, zonal lining/refractory fields, cooling duty and tap status from `/api/v1/state`. Arc flicker and particles are illustrative animations; wall colours are computed fields (not CFD). A 2D schematic is the fallback when WebGL is unavailable. Resources are disposed on page change and the frame rate is capped.

© 2026 Extractmet Private Limited (incubated at IIT Madras Research Park). See LICENSE.
