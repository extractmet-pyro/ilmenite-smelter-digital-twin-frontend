# API reference (v1)

Interactive OpenAPI documentation is served at `/docs` (Swagger UI) and `/redoc`; the machine-readable contract is `docs/openapi.json`. All state responses carry units, timestamps (`t_s`, UTC where applicable), `quality`, `source`, `model_version` and uncertainty where estimated.

| Method | Path |
|---|---|
| GET | `/` |
| GET | `/api/v1/alarms` |
| POST | `/api/v1/alarms/{tag}/ack` |
| GET | `/api/v1/audit` |
| POST | `/api/v1/auth/login` |
| GET | `/api/v1/auth/me` |
| GET | `/api/v1/balance/energy` |
| GET | `/api/v1/balance/mass` |
| POST | `/api/v1/charge/calculate` |
| GET | `/api/v1/config` |
| PUT | `/api/v1/config` |
| GET | `/api/v1/freeze-lining` |
| GET | `/api/v1/furnaces` |
| GET | `/api/v1/history` |
| GET | `/api/v1/history.csv` |
| POST | `/api/v1/hybrid/ablation` |
| POST | `/api/v1/hybrid/calibrate` |
| GET | `/api/v1/hybrid/estimator` |
| POST | `/api/v1/hybrid/predict` |
| POST | `/api/v1/hybrid/reconcile` |
| GET | `/api/v1/io-summary` |
| GET | `/api/v1/jobs` |
| GET | `/api/v1/jobs/{job_id}` |
| POST | `/api/v1/jobs/{job_id}/cancel` |
| GET | `/api/v1/literature` |
| GET | `/api/v1/materials` |
| POST | `/api/v1/materials` |
| GET | `/api/v1/materials-default` |
| GET | `/api/v1/materials/export` |
| POST | `/api/v1/materials/import` |
| DELETE | `/api/v1/materials/{mid}` |
| GET | `/api/v1/ml/dataset/summary` |
| GET | `/api/v1/ml/drift` |
| GET | `/api/v1/ml/models` |
| POST | `/api/v1/ml/predict` |
| GET | `/api/v1/ml/report` |
| POST | `/api/v1/ml/rollback/{name}` |
| POST | `/api/v1/ml/train` |
| GET | `/api/v1/mpc/approvals` |
| POST | `/api/v1/mpc/approve` |
| POST | `/api/v1/mpc/benchmark` |
| GET | `/api/v1/mpc/constraints` |
| POST | `/api/v1/mpc/optimize` |
| GET | `/api/v1/mpc/recommendations` |
| PUT | `/api/v1/mpc/targets` |
| POST | `/api/v1/optimization` |
| GET | `/api/v1/parameters` |
| GET | `/api/v1/reports` |
| GET | `/api/v1/scenarios` |
| POST | `/api/v1/sessions` |
| GET | `/api/v1/sessions` |
| DELETE | `/api/v1/sessions/{sid}` |
| POST | `/api/v1/simulation/checkpoint` |
| POST | `/api/v1/simulation/compare` |
| POST | `/api/v1/simulation/event` |
| GET | `/api/v1/simulation/events` |
| POST | `/api/v1/simulation/pause` |
| POST | `/api/v1/simulation/reset` |
| POST | `/api/v1/simulation/restore` |
| POST | `/api/v1/simulation/resume` |
| POST | `/api/v1/simulation/run` |
| POST | `/api/v1/simulation/scenario` |
| POST | `/api/v1/simulation/sensitivity` |
| POST | `/api/v1/simulation/start` |
| POST | `/api/v1/simulation/step` |
| POST | `/api/v1/simulation/stop` |
| POST | `/api/v1/slag/maps` |
| POST | `/api/v1/slag/properties` |
| GET | `/api/v1/slag/specs` |
| GET | `/api/v1/slag/ternary` |
| POST | `/api/v1/slag/tio2eq` |
| GET | `/api/v1/state` |
| GET | `/api/v1/tapping` |
| POST | `/api/v1/tapping/event` |
| GET | `/api/v1/telemetry/latest` |
| GET | `/api/v1/telemetry/tags` |
| POST | `/api/v1/thermodynamics` |
| GET | `/api/v1/thermodynamics/ellingham` |
| POST | `/api/v1/thermodynamics/gibbs` |
| GET | `/api/v1/thermodynamics/k-vs-T` |
| GET | `/api/v1/thermodynamics/reactions` |
| GET | `/api/v1/thermodynamics/species` |
| GET | `/health` |
| GET | `/ready` |

WebSocket: `GET /ws/v1/telemetry?session_id=…&token=…` - pushes `{type:"kpi", session, kpi, alarms}` at most once per second; polling fallback `GET /api/v1/telemetry/latest`.

Long computations (`/simulation/run`, `/simulation/compare`, `/simulation/sensitivity`, `/ml/train`, `/hybrid/ablation`, `/mpc/benchmark`, `/optimization` kinds pareto/economic) return a job record; poll `GET /api/v1/jobs/{job_id}`; cancel with `POST /api/v1/jobs/{job_id}/cancel`.

Roles and permissions: read (all roles), simulate (operator, process_engineer, metallurgist, administrator, model_developer), configure (process_engineer, administrator), approve (process_engineer, metallurgist, administrator), train (model_developer, process_engineer, administrator). `POST /api/v1/auth/login` returns a signed bearer token (HMAC-SHA256, 8 h).
