# Flash Smelting Furnace Digital Twin — Operator Desk (frontend)

HTML/CSS/JavaScript single-page application with **Three.js** (3D furnace cutaway) and **ECharts** (trends, balances, Sankey diagrams), built with Vite. Talks to `flash-smelting-furnace-digital-twin-backend` over REST and Server-Sent Events.

> SYNTHETIC DEMO DATA · ADVISORY ONLY · no plant write path.

## Views

| Group | Views |
|---|---|
| Operate | Overview · Plant flowsheet (bigger picture) · 3D furnace + capacity configurator · Furnace schematic (regions, dimensions, linings) · Dynamic simulation (10 trend panels, operator inputs, events, lab results) · Alarms & diagnostics |
| Process engineering | Steady state & inverse (stream compositions and weights, balances, energy, sweeps) · Materials & blending (lots, mineral expansion, LP blend, CSV/XLSX import) · Reaction shaft (particle T/conversion by size) · Settler & tapping · Heat transfer & refractory · Thermochemistry (extents, activities, potentials, properties, provenance) |
| Supervisory / AI | State estimation (EKF ±2σ, innovations, observability, reconciliation, calibration) · ML soft sensors (registry, baselines, intervals, importance) · Advisory MPC (recommendation, predictions, constraints, accept/reject, benchmark) · Scenarios & optimisation (library, tornado, trade-off) |
| System | Health, units, roles, key equations, tag dictionary, limitations, audit |

## Quick start

```bash
npm ci
cp .env.example .env            # VITE_API_BASE_URL=http://localhost:8000
npm run dev                     # http://localhost:5173
npm run lint && npm test && npm run build
```

Runtime override of the backend URL without rebuilding: edit `public/config.js` (`window.FSF_CONFIG.apiBase`).

End-to-end check and screenshots (backend + `npm run preview` running): `python tests/e2e/e2e_screens.py --steps 240` → `docs/screenshots/`.

Deployment on Render (static site): **docs/Deployment_Guide.md**.

## Literature calibration (release 1.1)

Constants and the base case are checked against published plant, laboratory and model data: `docs/Literature_Calibration.md`, the *Literature calibration* view, and `GET /api/v1/calibration/literature`. Three parameters (magnetite rate, matte–slag heat transfer, residence times) have no public data and must be fitted on site. See `CHANGELOG.md`.

## Access (password-free by default)

`AUTH_MODE=open` (default) — no login screen; everyone gets `OPEN_ACCESS_ROLE` (default `admin`). Anyone with the URL can operate the simulator, so use it for synthetic-data demos.
`AUTH_MODE=login` — usernames and passwords from `DEMO_USERS` (`user:password:role,...`).
Check the mode: `GET /api/v1/auth/config`.
