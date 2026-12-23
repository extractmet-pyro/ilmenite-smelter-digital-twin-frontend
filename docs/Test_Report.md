# Test Report — frontend

Release 1.1.0 · run 2026-12-23 · Node 20, Vite 5.4.11, vitest 2.1.8

**Result: 15 passed, 0 failed** (4 test files). Lint: 25 files, 0 problems. Production build: OK.

| Check | Command | Result |
|---|---|---|
| Unit tests | `npm test` | 15 passed (format, api client incl. password-free mode, store, view registry) |
| Lint | `npm run lint` | 25 files, 0 problems |
| Build | `npm run build` | OK (three.js and ECharts in separate chunks) |
| End-to-end | `tests/e2e/e2e_screens.py` against a running backend | all 18 views rendered with no page errors after 240 simulation steps; screenshots in `docs/screenshots/` |

## Unit test output

```
 ✓ tests/unit/api.test.js (6 tests) 5ms
 ✓ tests/unit/format.test.js (6 tests) 22ms
 ✓ tests/unit/views.test.js (1 test) 2ms
 ✓ tests/unit/store.test.js (2 tests) 2ms
 Test Files  4 passed (4)
      Tests  15 passed (15)
```

## End-to-end result

```json
{
 "session": "sim-9fc3d73162",
 "steps": 240,
 "errors": {
  "overview": [],
  "flowsheet": [],
  "furnace3d": [],
  "schematic": [],
  "dynamic": [],
  "alarms": [],
  "steady": [],
  "materials": [],
  "shaft": [],
  "settler": [],
  "heat": [],
  "thermo": [],
  "estimation": [],
  "ml": [],
  "mpc": [],
  "scenarios": [],
  "calibration": [],
  "admin": []
 }
}
```

## Not covered

* Browsers other than Chromium (Playwright Chromium used for e2e).
* Visual regression against stored images.
