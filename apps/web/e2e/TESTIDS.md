# E2E test ids (proposal: platform → web, via the coordinator)

Status: **proposal**, 22 Nov 2026. Owner of the list: platform. The web agent puts the ids on elements; changes go
through the coordinator. The specs in `apps/web/e2e` use only these ids plus roles and accessible names.

Rules
- Prefer roles and Czech accessible names (`getByRole("button", { name: "Spočítat dopad" })`). A test id is for
  elements without a stable role or name, or where the copy may still change.
- Ids are kebab-case, stable and language-neutral. Never put user data into an id. Lists use one id per row plus
  `data-*` attributes for the key (e.g. `data-closure-id`, `data-edge-id`).
- The same id is used on desktop (panel) and phone (bottom sheet); tests never branch on the layout for ids.
- Keep the ids in production builds (they are cheap; the e2e job runs against `vp build` + `vp preview`).

## Shell (exists)
| id | element |
|---|---|
| `map-region` | full-screen map container (`<main id="mapa">`) |
| `panel` | desktop floating panel (380 px) |
| `bottom-sheet` | phone bottom sheet |

## Map and hour (D-01, D-01b, D-02)
| id | element | notes |
|---|---|---|
| `map-ready` | hidden marker rendered when the road layer is hit-testable | `data-ready="true"`; perf + flows wait on it |
| `street-search` | the "Najít ulici" combobox input | also `input[type=search]` for perf |
| `date-button` | day picker trigger on the hour card | text = shown date |
| `hour-slider` | the hour slider thumb (`role=slider`) | |
| `hour` | the "7:00–8:00" label | already used by perf.spec |
| `segment-card` | hover/focus card | `data-edge-id` |
| `legend` | map legend | `data-variant="provoz|zmena|objizdky|planovane"` |

## Wizard (D-05a, D-05, D-06)
| id | element | notes |
|---|---|---|
| `wizard-stepper` | "1 Úseky · 2 Termín · 3 Dopad" | current step via `aria-current="step"` |
| `selected-segments` | list of chosen segments | |
| `selected-segment` | one row | `data-edge-id`; remove = button "Odebrat úsek" |
| `selected-length` | "120 m" total | |
| `owner-blocked` | mixed-owner reason text | |
| `closure-form` | step 2 form | fields by label: "Název práce", "Termín od–do", "Dny", "Denní okno" |
| `compute-progress` | progress card (`role=status`) | `data-status="running|cancelled|error"` |
| `compute-elapsed` | "0:24" | |

## Result (D-07, D-07b, D-07c, D-15, D-16)
| id | element | notes |
|---|---|---|
| `impact-result` | result section; heading "Dopad uzavírky · modelový odhad" | `data-closure-id`, `data-run-key` |
| `impact-day-strip` | day strip | days: `impact-day` with `data-date`, `data-state="ready|missing|running"` |
| `kpi-delay` | "Zdržení navíc" value (+412) | the KPI row; absent when the warning replaces it |
| `impact-warning` | D-16 / D-16b replacement row | `data-kind="lost-trips|zero-exposure"` |
| `top-changes` | "Největší změny" collapsible | rows `top-change` with `data-edge-id` |
| `detour-list` | detour rows | rows `detour-route` with `data-category="car|truck|mhd"`, `data-status="ok|cut-off|not-allowed|error|pending"` |
| `detour-attribution` | attribution text | |

## Closures and status flow (D-04, D-08 … D-13)
| id | element | notes |
|---|---|---|
| `closure-list` | planned closures list | rows `closure-row` with `data-closure-id`, `data-status` |
| `closure-filter` | status filter chips | |
| `closure-detail` | detail panel | `data-closure-id`, `data-status` |
| `status-badge` | status badge | `data-status="draft|pending|approved|rejected|withdrawn"` |
| `status-timeline` | "Průběh stavu" | |
| `conflict-banner` | "Možný souběh uzavírek" | |
| `decision-dialog` | D-11 / D-11b dialog | |
| `login-button` / `user-menu` | session chrome | demo login picks a user by name |

## System states (D-20*)
| id | element |
|---|---|
| `empty-state` | D-20a |
| `loading-state` | D-20b |
| `error-state` | D-20c / D-20e (`data-kind`) |
| `basemap-error` | D-20d |
