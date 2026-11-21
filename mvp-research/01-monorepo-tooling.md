# 01 · Monorepo, toolchain, contracts and test tooling — MVP "Plánovač uzavírek · Olomouc"

22 Nov 2026 · Research only. Scratch trials in `/tmp/mvp-research-scratch/monorepo-tooling/` (Apple Silicon, macOS 26, global `vp` 1.5.0, local `vite-plus` 1.5.0 → 1.7.0, bun 1.4.4 and 1.4.5, Node 26.12.1, uv 0.13.6).
Tags: **V** = I opened the primary source (link). **M** = I measured or tried it locally. **U** = unverified or second-hand.

## 1. Recommendation

1. **The monorepo lives at the repo root.** Bun workspaces are `apps/*`, `packages/*` and `services/*`. `closure-simulator/`, `route-optimizer*/` and the research folders stay outside the workspaces. Fmt, lint and hook globs exclude them, and `closure-simulator` keeps its own npm and uv setup until the MVP replaces it. **M**: npm still works inside a sub-folder of a bun-root repo; `vp check` and the hooks leave legacy files untouched once ignored.
2. **Pins:** `vite-plus` **1.7.0** (released 17 Nov 2026). The catalog maps `vite` to `npm:@voidzero-dev/vite-plus-core@8.3.8000`, which bundles Vite 8.3.8, Rolldown 1.2.19, Vitest 5.1.0, Oxlint 1.94.0, Oxfmt 0.79.0, tsdown 0.23.4 and tsrs 7.1.0-beta.tsrs2. Pin bun **1.4.4** in `devEngines.packageManager` (`onFail: "download"`), Node **26.13.1** LTS in `.node-version`, and **one** TypeScript, **7.0.2**, for the whole workspace. **V** [release notes](https://github.com/voidzero-dev/vite-plus/releases), **M** `vp toolchain`; the full `check`/`test`/`build` run passes with both bun 1.4.4 and 1.4.5.
3. **`vp check` is the only static gate for TypeScript.** It runs oxfmt, oxlint (type-aware) and the tsrs type check. Drop `tsc`/`tsc -b` from every script and task. **M**: inside a cached `vp run`, TS 7's Go `tsc` gets false cache hits, so a type error passes `vp run build` (seen on both 1.5.0 and 1.7.0).
4. **Workspace packages:**
   - `apps/web`: React 19.3.1, shadcn components added via CLI 4.23.0, Tailwind 4.3.5, MapLibre and deck.gl code copied from `closure-simulator/src`.
   - `services/sim`: a uv project on Python 3.12 with FastAPI 0.165.0 and uvicorn 0.54.0. It holds the API, the scenario runner and the pipeline modules copied from the prototype.
   - `packages/api-client`: `openapi.json` plus the orval output.
   - `packages/map`: the map engine, as proposed in 03-map-rendering.
   - There is no `packages/ui`, and no `vp pack`: internal packages export TS source (`"exports": {".": "./src/index.ts"}`). **M**
   - The Python directory name is cosmetic: 04-backend-api uses `apps/api`, and both names fit the workspace globs.
5. **Python tooling:** ruff 0.17.6 (lint and format), **ty 0.0.107** as the type gate on new `services/sim` code (the legacy pipeline is excluded until fixed), pytest 9.2.0 with **httpx2 2.16.2** (needed by Starlette 1.x `TestClient`, **M**), and `[tool.uv] required-version = ">=0.13.6,<0.14"`. Commit `.python-version` = `3.12`. Without it, uv 0.13 picks Python 3.15, and duckdb 2.0.1 only ships cp311/cp312 wheels. **V** [uv 0.13.0](https://github.com/astral-sh/uv/blob/main/CHANGELOG.md), [PyPI duckdb](https://pypi.org/project/duckdb/2.0.1/#files).
6. **Python joins the task graph through a shim.** `services/sim/package.json` (`@uzavirky/sim`, private, no deps) plus `services/sim/vite.config.ts` define `run.tasks` that call `uv run …` (cwd = package dir). Give them explicit `cache.input`, `cache.untrackedEnv: ["UV_*","SUMO_HOME"]` and `cache.env: ["UZAVIRKY_DATA_DIR"]`. Set `cache: false` on dev servers. **M**: automatic file tracking does see Python reads, but cached tasks run with a **stripped env**.
7. **API contract:**
   - FastAPI writes `openapi.json` from a deterministic export task: sorted keys, UTF-8, trailing newline.
   - **orval 8.48.0** generates the client with `client: "react-query"`, `httpClient: "fetch"` and `mode: "tags-split"`, for **@tanstack/react-query 5.108.2**.
   - Commit both `openapi.json` and `src/gen/**`. The `generate` task `dependsOn: ["@uzavirky/sim#openapi"]`.
   - The CI drift check is `git diff --exit-code -- packages/api-client`.
   - FastAPI's native SSE routes write OpenAPI 3.2 `itemSchema` into a 3.1.0 document, and orval's validator rejects it (04 found this, and I reproduced it, **M**). A 10-line `portable()` step in the export script moves it to `x-itemSchema`, after which orval generates cleanly (**M**). The stream itself is read with `EventSource` and typed by the generated model.
   - **M**: the chain invalidates correctly (`app.py` → `openapi.json` → `src/gen`), `vp check` flags misuse of a field, and React Query resolves to a single instance.
8. **FastAPI conventions:**
   - `generate_unique_id_function=lambda route: route.name`, so hooks get names like `useSubmitScenario` instead of `useSubmitApiScenarioPost`.
   - JSON stays snake_case.
   - Errors keep the prototype shape `{error: string}`, declared via `responses={4xx: {"model": ApiError}}`.
   - **V** [FastAPI generate-clients](https://fastapi.tiangolo.com/advanced/generate-clients/).
9. **Tests:**
   - `vp test` (Vitest 5.1.0) for unit tests, limited to `src/**/*.test.{ts,tsx}`.
   - **Playwright 1.65.1** in `apps/web/e2e`: Chromium, desktop 1440×1000 and phone 390×844. Port `closure-simulator/e2e/perf.spec.ts` with its budgets.
   - **@axe-core/playwright 4.14.0** checks WCAG 2.0/2.1/2.2 A and AA and fails on *serious* or *critical* findings.
   - pytest covers the API and the simulation.
   - **M**: the whole stack runs through `vp exec playwright test` with `vp preview` as the webServer.
10. **Agent UI reviews:** use **`@playwright/cli` 0.1.25** plus its skills (`open --device`, `resize`, `set-reduced-motion`, snapshots, screenshots, tracing) as the primary driver. Use **chrome-devtools-mcp 1.13.0** for performance traces, Lighthouse and CPU/network emulation. **V** [playwright-cli docs](https://playwright.dev/docs/getting-started-cli), [CDT-MCP tools](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/tool-reference.md), **M** `playwright-cli --help`.
11. **Git hooks:** the root `"prepare": "vp config"` installs `.vite-hooks/pre-commit` = `vp staged`. Staged globs are scoped to `{apps,packages}/**` (running `vp check --fix`) and `services/**/*.py` (running ruff through uv). **M**: legacy files are left untouched, unused Python imports are removed, and TS gets formatted.
12. **CI:** one GitHub Actions workflow on `ubuntu-24.04` with SHA-pinned `actions/checkout` v7.0.1, `voidzero-dev/setup-vp` v1.22.0 and `astral-sh/setup-uv` v10.4.0. Job **check** runs fmt/lint/types, ruff, ty, pytest, vitest, the drift check and the build. Job **e2e** runs Playwright with the API mocked. Every `vp run` gets `--no-cache`, and Vite Task results are not restored across runs. **V** [setup-vp](https://github.com/voidzero-dev/setup-vp), [setup-uv](https://github.com/astral-sh/setup-uv).
13. **Data:** `/data/` at the root stays gitignored and is reached through `UZAVIRKY_DATA_DIR`. To populate it, either APFS-clone with `cp -cR closure-simulator/data data` (**M**: 200 MB in 3 ms, no extra disk) or point the variable at `closure-simulator/data`. Copy the 10 MB `closure-simulator/public/data` to `apps/web/public/data` and commit it.
14. **Ports must not collide with the prototype** (5173/4173/8765), which keeps running. The MVP uses web dev **5180**, preview **4180** and API **8780**, always with `--strictPort`. **M**: other local Vite servers are already listening on 5173 and 5199.
15. Optional: `vp upgrade` the global CLI from 1.5.0 to 1.7.0. Global `vp` already delegates to the local `vite-plus` 1.7.0 (**M**).

## 2. Alternatives considered

| Option | Verdict | Why | Evidence |
|---|---|---|---|
| Vite+ 1.7.0 vs 1.6.0/1.5.x | **1.7.0**, 1.6.0 as fallback | 1.7 moves type-aware lint and type-check to tsrs (TS 7.1-beta port), cutting memory by about 50%. It is 4 days old, so diagnostics may change. Releases ship weekly (1.0 on 28 Sep 2026; 6.6k stars, 185 open issues+PRs). | **V** [releases](https://github.com/voidzero-dev/vite-plus/releases), **M** |
| Turborepo / Nx | Reject | `vp run` is mandated and already has a task graph, `dependsOn`, filters and fs-tracked caching. | **V** [viteplus.dev/guide/run](https://viteplus.dev/guide/run) |
| ESLint+Prettier / Biome | Reject | Oxlint and Oxfmt are bundled and configured in `vite.config.ts`. Oxlint covers the react, jsx-a11y and vitest plugins (**M**: rules-of-hooks and jsx-a11y fire). | **V** [lint config](https://viteplus.dev/config/lint) |
| `tsc -b && vp build` (template default) | Reject | Masks type errors under caching (**M**) and type-checks twice. | **M** |
| `vp pack` internal libs | Reject | Source exports are enough. tsdown dts on TS 7 warns "no stable API" and broke once a second TS version entered the workspace (**M**). | **M** |
| shadcn `--monorepo` (`packages/ui`) | Reject for now | There is one app; components live in `apps/web/src/components/ui`. | **M** init works |
| **orval 8.48.0** | **Pick** | No TypeScript-API dependency, so it works on TS 7 (**M**). The SSE `itemSchema` failure is fixed by normalising at export (**M**). Generates React Query hooks and a fetch client, optionally zod. Active: release 14 Nov 2026, 6.6k stars, 28 open issues+PRs. | **V** [releases](https://github.com/orval-labs/orval/releases), [docs](https://orval.dev/docs/guides/react-query) |
| @hey-api/openapi-ts 0.99.0 (stable) | Reject | Crashes on TS 7 (`ts.SyntaxKind` undefined, **M**). The fix exists only in `next` prereleases; no stable release since June. 681 open issues+PRs, PRs locked, GHSA range mismatch reported. | **V** [#4235](https://github.com/hey-api/hey-api/issues/4235) |
| hey-api `0.0.0-next-20260930190945` | Fallback | Works on TS 7 (**M**), and FastAPI docs recommend Hey API. It is a prerelease and single-maintainer. | **V** [#4235](https://github.com/hey-api/hey-api/issues/4235), [FastAPI](https://fastapi.tiangolo.com/advanced/generate-clients/) |
| openapi-typescript 7.13 + openapi-fetch 0.17 + openapi-react-query 0.5.4 | Reject (04-backend-api picks it with a TS 5.9 sidecar) | **Maintenance mode since 19 Sep 2026, including no security patches; the maintainer asks users to migrate.** Breaks on TS 7 (`ts.factory`) and needs a second TS in a sidecar package. | **V** [#2874](https://github.com/openapi-ts/openapi-typescript/issues/2874), [#2841](https://github.com/openapi-ts/openapi-typescript/issues/2841) |
| Hand-written fetch + types | Reject | Drifts silently. The prototype's `ScenarioStatus` already differs from `serve.py`. | repo |
| uv workspace at root vs single project | **Single project** `services/sim` | One Python service; a root uv workspace adds `--package` flags and makes ruff/ty roots scan the legacy pipeline. A workspace also works (**M**) if a second service appears. | **M** |
| ty 0.0.107 | **Pick** (beta) | About 0.5 s for 7.8k lines; 106 diagnostics on the legacy pipeline (mostly Optional/JSON typing). PyPI status "4 - Beta", 20k stars, releases weekly. | **M**, **V** [PyPI](https://pypi.org/project/ty/) |
| pyright 1.1.414 / basedpyright 1.40.2 | Fallback | Stable, about 1.6 s. Pyright reports 141 errors on the same code; basedpyright's defaults report 380 errors and 7,538 warnings. | **M** |
| pyrefly 1.5.0 / mypy 2.4.1 | Not needed | Pyrefly is stable (1.0 called production-ready, **U**) but would be a third toolchain. | **V** PyPI |
| Vitest browser mode for components | Defer | Playwright e2e plus pure-logic unit tests cover the MVP. Add it only for complex panels. | **V** [vitest-v5](https://viteplus.dev/guide/vitest-v5) |
| Playwright MCP 0.0.86 | Secondary | Playwright itself recommends the CLI for coding agents (token-efficient) and MCP for long exploratory loops. | **V** [playwright.dev](https://playwright.dev/docs/getting-started-cli) |
| agent-browser 0.43.0 (Vercel) | Not chosen | Capable, with snapshot refs and 53k stars, but 569 open issues+PRs and a different engine from our e2e. | **V** npm/GitHub; features **U** |
| husky / lefthook / lint-staged | Reject | `vp hooks` and `vp staged` are built in (bundled lint-staged 17.6.1). | **V** [commit hooks](https://viteplus.dev/guide/commit-hooks) |
| Monorepo in a sub-folder (`mvp/`) | Alternative | Gives isolation, but needs `working-directory` everywhere and a later move. Root plus ignores is proven (**M**). | **M** |
| Git LFS / DVC for `data/` | Reject | The 1 GB is regenerable and was already rejected in `closure-simulator/research/03`. | repo |

## 3. Open questions for the user

1. **Reconcile with the sibling reports:**
   - **Contract generator:** orval here vs openapi-typescript in 04. Default: orval, because openapi-typescript gets no security fixes.
   - **Python:** 04 proposes 3.14; 05 pins 3.12 with `duckdb==2.0.1`, which has **no cp313/cp314 wheels** (**V** PyPI files). Default: 3.12. 3.14 only works with `duckdb<2` (1.5.2 has cp314).
   - **Pipeline code:** 04 uses `closure-simulator/pipeline` in place as a uv-workspace member; this report copies it into the service. Default: copy, so MVP changes cannot break the prototype and retiring `closure-simulator/` needs no move.
2. **Where does the monorepo live?** Default: the repo root, with legacy folders ignored. Alternative: a `mvp/` sub-folder.
3. **Python type gate.** Default: **ty 0.0.107**, which is beta; use `# ty: ignore[rule]` sparingly. Alternative: pyright 1.1.414 (stable, slower, noisier).
4. **JSON field casing.** Default: snake_case end to end (no aliasing). Alternative: Pydantic `alias_generator=to_camel` for camelCase in TS.
5. **CI scope on the private repo**, where Actions minutes are metered. Default: PRs and `main` pushes, Linux only, Chromium only, about 5–8 min per run (**U** estimate).
6. **Should the e2e job also run the real SUMO runner on a small fixture network?** Default: no. CI mocks `/api`, and real-runner e2e runs only locally, as in the prototype (`RUNNER` guard).

## 4. Risks and mitigations

| Risk | Mitigation |
|---|---|
| **Stale cache hits.** Vite Task's fspy misses file reads by TS 7's Go `tsc` on macOS (**M**) and by Bun on Linux ([vite-task#777](https://github.com/voidzero-dev/vite-task/issues/777), **V**, open). | No `tsc` in tasks; type-check only via `vp check`. Give explicit `cache.input` to any task run by Bun or Go. CI uses `--no-cache` and no task-cache restore. When in doubt, run `vp cache clean`. |
| **Cached tasks get a clean env** (`UV_*`, `SUMO_HOME` and custom variables dropped, **M**). | List them in `cache.untrackedEnv`, or in `cache.env` when they change results (`UZAVIRKY_DATA_DIR`). |
| **TS 7.0 has no stable compiler API** (until 7.1). Tools built on `typescript` break: hey-api stable, openapi-typescript, and tsdown dts warns (**M**). | orval; exactly one TS version in the workspace (a second TS made bun create a second vite-plus-core variant and broke `vp pack`, **M**). |
| **tsrs targets TS 7.1-beta**, so `vp check` diagnostics can differ from editor TS 7.0.2. | Treat `vp check` as the source of truth. If tsrs misfires, pin `vite-plus` 1.6.0 (tsgolint backend). |
| **Vite+ ships weekly**, and breaking tool bumps arrive inside minors (Oxfmt → Prettier 3.10.1 formatting). | Pin exact versions in the catalog. After an upgrade, run `vp check --fix --continue-on-error` and commit separately. |
| **Template defects.** `vp create vite` in a monorepo writes `import { defineConfig } from "vite"`, which fails its own `prefer-vite-plus-imports` rule, and a package-level `lint` block that `vp check` ignores (**M**). | Run `vp check --fix` once and move react lint rules to root `lint.overrides`. |
| **Vitest picks up Playwright specs** (`e2e/*.spec.ts`, **M**). | `test.include: ["src/**/*.test.{ts,tsx}"]` |
| **Starlette 1.10 `TestClient` needs `httpx2`** (**M**). | Add `httpx2==2.16.2` to the dev group. |
| **uv 0.13 defaults to Python 3.15**, and duckdb 2.0.1 has only cp311/312 wheels. | Commit `.python-version` = `3.12` and `requires-python = ">=3.12,<3.13"`. |
| **1 GB of artefacts outside git.** `run.json` and `net.net.xml` embed absolute `/Users/…/closure-simulator/…` paths (**M**). | Treat those paths as provenance only. Rebuild the base run in the new location before the demo, and keep the `RUNNER`-style guard in e2e. |
| **Hooks apply repo-wide** (`core.hooksPath`). | Scope the staged globs; legacy edits bypass the hooks (**M**). `VP_GIT_HOOKS=0` is the escape hatch. |
| **Generated client churn and review noise.** | `src/gen/**` is fmt/lint-ignored and committed. Reviewers diff `openapi.json` only. |
| **Agent reviewers fight over ports and sessions.** | One `PLAYWRIGHT_CLI_SESSION` per agent; the MVP uses fixed ports 5180/4180/8780. |

## 5. Expert context pack

~~~md
# Monorepo, toolchain, contracts, tests — expert context (Nov 2026)
Repo /Users/danth3b0t/projects/hackathon-upol. Monorepo = repo root. Legacy closure-simulator/ (npm+uv, ports 5173/4173/8765)
must keep working: never add it to workspaces; it is ignored by fmt/lint/hooks. route-optimizer*/ deprecated: don't read.

## Pins
vite-plus 1.7.0 (catalog; vite: npm:@voidzero-dev/vite-plus-core@8.3.8000 = Vite 8.3.8, Vitest 5.1.0, Oxlint 1.94.0,
Oxfmt 0.79.0, tsrs 7.1.0-beta.tsrs2, tsdown 0.23.4) · bun 1.4.4 (devEngines, onFail download) · Node 26.13.1 (.node-version)
typescript 7.0.2 (single version!) · react/react-dom 19.3.1 · @vitejs/plugin-react 6.3.0 · tailwindcss + @tailwindcss/vite 4.3.5
shadcn CLI 4.23.0 · @tanstack/react-query 5.108.2 · orval 8.48.0 · @playwright/test 1.65.1 · @axe-core/playwright 4.14.0
@playwright/cli 0.1.25 · chrome-devtools-mcp 1.13.0 · maplibre-gl 6.19.0 · @deck.gl/* 9.4.1
Python 3.12 (.python-version) · uv >=0.13.6,<0.14 · fastapi 0.165.0 · uvicorn 0.54.0 · eclipse-sumo 1.28.0 · ruff 0.17.6
ty 0.0.107 · pytest 9.2.0 · httpx2 2.16.2 (Starlette 1.x TestClient needs it)

## Layout
package.json  vite.config.ts  .node-version  bun.lock  .vite-hooks/pre-commit (= "vp staged")  .github/workflows/ci.yml
apps/web/            @uzavirky/web: vite.config.ts, src/, src/components/ui (shadcn), public/data (committed), e2e/, playwright.config.ts
packages/map/        @uzavirky/map: MapStage/MapModule engine (owned by the map expert, see 03-map-rendering.md)
packages/api-client/ @uzavirky/api-client: openapi.json + src/gen/** (both committed, generated), orval.config.ts, src/index.ts
services/sim/        @uzavirky/sim: package.json shim + vite.config.ts tasks, pyproject.toml, uv.lock, src/uzavirky_sim/, tests/
data/                gitignored artefacts (UZAVIRKY_DATA_DIR); clone: cp -cR closure-simulator/data data (APFS, instant)

## Root package.json (essentials)
{ "private": true, "type": "module", "workspaces": ["apps/*", "packages/*", "services/*"],
  "scripts": { "prepare": "vp config", "dev": "vp run --parallel --filter @uzavirky/web --filter @uzavirky/sim dev",
               "ready": "vp check && vp run -r check && vp run -r test && vp run @uzavirky/web#build" },
  "devDependencies": { "vite": "catalog:", "vite-plus": "catalog:" }, "overrides": { "vite": "catalog:" },
  "catalog": { "vite": "npm:@voidzero-dev/vite-plus-core@8.3.8000", "vite-plus": "1.7.0", "typescript": "7.0.2",
               "react": "19.3.1", "react-dom": "19.3.1", "@tanstack/react-query": "5.108.2" },
  "devEngines": { "packageManager": { "name": "bun", "version": "1.4.4", "onFail": "download" } } }
Packages consume each other as TS source: "exports": { ".": "./src/index.ts" }, dep "workspace:*". No vp pack.

## Root vite.config.ts
import { defineConfig } from "vite-plus";
const ignore = ["packages/api-client/src/gen/**", "packages/api-client/openapi.json", "closure-simulator/**",
  "route-optimizer*/**", "idea-research/**", "modernization-research/**", "mvp-research/**", "/*.md", "*.txt"];
// "/*.md" = root-level briefs/notes only (anchored; nested README.md files are still formatted)
export default defineConfig({
  staged: { "{apps,packages}/**/*.{ts,tsx,js,json,css,md}": "vp check --fix",
            "services/**/*.py": ["uv run --project services/sim ruff check --fix", "uv run --project services/sim ruff format"] },
  fmt: { ignorePatterns: ignore },
  lint: { ignorePatterns: ignore, options: { typeAware: true, typeCheck: true },
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    overrides: [{ files: ["apps/web/**"], plugins: ["react", "jsx-a11y"], rules: { "react/rules-of-hooks": "error" } }] },
});   // run.cache default = tasks only. Do NOT set run.cache: true (template does) → caches package.json scripts too.
Lint/fmt config lives ONLY at root (package-level lint blocks are ignored by vp check). Import from "vite-plus", not "vite".

## apps/web/vite.config.ts essentials
plugins: lazyPlugins(() => [react(), tailwindcss(), precompressed()])   // port precompressed() from closure-simulator
resolve.alias "@" → ./src (tsconfig "paths": {"@/*": ["./src/*"]}, no baseUrl in TS 7) · worker.format "es"
server: { port: 5180, strictPort: true, proxy: { "/api": "http://127.0.0.1:8780" } } · preview: { port: 4180, strictPort: true, proxy }
test: { include: ["src/**/*.test.{ts,tsx}"] }   // else Vitest runs Playwright e2e specs
package.json scripts: "dev": "vp dev", "build": "vp build" (NO tsc -b), "preview": "vp preview", "e2e": "playwright test"
Unit tests import from "vite-plus/test".

## services/sim (Python in the task graph)
pyproject: [project] requires-python=">=3.12,<3.13", deps pinned ==; [dependency-groups] dev=[ruff, ty, pytest, httpx2]
[tool.uv] required-version=">=0.13.6,<0.14"; [tool.ruff] line-length=120, [tool.ruff.lint.isort] known-first-party=["uzavirky_sim"]
[tool.ty.src] include=["src","tests"] (exclude copied legacy modules until fixed: exclude=["src/uzavirky_sim/legacy"])
vite.config.ts:
const py = ["src/**/*.py", "tests/**/*.py", "pyproject.toml", "uv.lock"];
const env = { untrackedEnv: ["UV_*", "SUMO_HOME"], env: ["UZAVIRKY_DATA_DIR"] };
run.tasks = {
  dev:     { command: "uv run uvicorn uzavirky_sim.api:app --host 127.0.0.1 --port 8780 --reload", cache: false },
  openapi: { command: "uv run python -m uzavirky_sim.openapi ../../packages/api-client/openapi.json",
             cache: { input: py, ...env, output: [{ pattern: "packages/api-client/openapi.json", base: "workspace" }] } },
  check:   { command: ["uv run ruff check", "uv run ruff format --check", "uv run ty check"], cache: { input: py, ...env } },
  test:    { command: "uv run pytest -q", cache: { input: py, ...env, output: [] } } }
openapi.py: json.dumps(portable(app.openapi()), ensure_ascii=False, indent=2, sort_keys=True) + "\n", where portable()
moves text/event-stream "itemSchema" (OpenAPI 3.2, emitted by fastapi.sse) to "x-itemSchema" + schema {type: string}; orval's
validator rejects itemSchema otherwise. Importing the app must not start SUMO or touch data (export runs in CI without data/).
FastAPI(generate_unique_id_function=lambda r: r.name); every route has response_model + responses={404: {"model": ApiError}}.
Copy (don't move) closure-simulator/pipeline/{simulate,network,demand,sensors,registry,inputs,tests}; replace the
hard-coded ROOT/"data"/… paths with one paths.py reading UZAVIRKY_DATA_DIR (default <repo>/data). serve.py → FastAPI.

## packages/api-client
orval.config.ts: defineConfig({ api: { input: { target: "./openapi.json" }, output: { mode: "tags-split",
  target: "src/gen/api.ts", schemas: "src/gen/model", client: "react-query", httpClient: "fetch", clean: true } } })
vite.config.ts: run.tasks.generate = { command: "orval", dependsOn: ["@uzavirky/sim#openapi"] }
package.json: peerDependencies react + @tanstack/react-query (catalog); devDependencies orval 8.48.0.
Fetch client returns {data, status, headers} unions (no throw on 4xx) → narrow on status.
Regenerate: vp run @uzavirky/api-client#generate. Check single React Query copy: vp why @tanstack/react-query.

## Tests
vp test (unit, pure logic: congestion classes, KPI formatting, date/day sets). pytest: API via fastapi.testclient.
Playwright (apps/web/e2e): projects desktop 1440×1000 and phone 390×844 (hasTouch, isMobile), locale cs-CZ,
timezoneId America/New_York (display must not depend on viewer clock), webServer "vp preview --host 127.0.0.1 --port 4180 --strictPort".
Run the API only when data exists (RUNNER guard as in closure-simulator/playwright.config.ts); in CI mock /api via page.route.
perf.spec.ts: copy budgets {searchReadyMs 2500, pickReadyMs 3500, hourSwitchMs 80, mainJsGzipKb 420}; CDP throttling = Chromium only.
axe: new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa","wcag22aa"]); fail on impact serious|critical.
  Run per key state (D-01, card open, result, phone sheet). Map canvas contrast is out of axe's reach → text alternatives.
Playwright 1.65 breaking: actions wait for non-inert elements; test.skip()/fixme() take description only.
Commands: vp -C apps/web exec playwright install --with-deps chromium · vp run @uzavirky/web#e2e

## Agent UI review (adversarial)
npm i -g @playwright/cli@0.1.25 && playwright-cli install --skills
playwright-cli open http://127.0.0.1:4180 --device "iphone 15" | resize 1440 1000 | set-reduced-motion reduce
snapshot (aria tree with refs) · screenshot --filename=… · console · requests · tracing-start/stop
One session per agent: PLAYWRIGHT_CLI_SESSION=<reviewer>. Perf/Lighthouse: chrome-devtools-mcp@1.13.0
(performance_start_trace/stop, lighthouse_audit, emulate CPU/network — one emulate call with all settings).

## Daily commands
vp install · vp run dev · vp check [--fix] · vp test · vp run -r check · vp run -r test · vp run @uzavirky/web#build
vp run @uzavirky/api-client#generate · vp run -v <task> (why hit/miss) · vp cache clean · vp toolchain · vp env doctor
vp dlx shadcn@4.23.0 add <component>   (NOT "vp dlx pkg -- args": "--" is passed through) then vp check --fix
vp hooks status · VP_GIT_HOOKS=0 git commit … (bypass)

## CI (.github/workflows/ci.yml, ubuntu-24.04, permissions contents: read)
uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
uses: voidzero-dev/setup-vp@cab1ab9eaff52d4857875f4f2c016e36af8f2c76 # v1.22.0  with: version 1.7.0,
      node-version-file .node-version, cache true, run-install false   → run: vp install --frozen-lockfile
uses: astral-sh/setup-uv@1db35dd8eee11c5894872e0b383ae6c406cf738d # v10.4.0  with: version 0.13.6
run: uv sync --locked --directory services/sim
check job: vp check · vp run --no-cache -r check · vp run --no-cache -r test ·
  vp run --no-cache @uzavirky/api-client#generate && git diff --exit-code -- packages/api-client · vp run --no-cache @uzavirky/web#build
e2e job: same setup + playwright install chromium + vp run --no-cache @uzavirky/web#e2e;
  on failure upload apps/web/playwright-report with actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2

## Gotchas (verified Nov 2026)
- TS 7 tsc inside cached vp run = false cache hits (Go binary reads untracked). Bun-run tasks on Linux same (vite-task#777).
- Cached vp tasks get a clean env: list needed vars in cache.env / cache.untrackedEnv. cache:false tasks get full env.
- vp check stops after a fmt failure; use --continue-on-error for full reports.
- vp build/dev/preview at the root needs a target: use vp -C apps/web <cmd> or vp run.
- Args after the task name are forwarded to the task (vp run x --last-details is wrong; flags go before the task).
- `npm` at the root fails EBADDEVENGINES (bun-pinned); use vp/bun. npm inside closure-simulator/ still works.
- A second "typescript" version anywhere in the workspace creates extra vite-plus-core variants → tsdown/vp pack can break.
- uv 0.13 defaults to Python 3.15; .python-version 3.12 is required (duckdb 2.0.1 wheels: cp311/cp312 only).
- ruff 0.17 default target is py311 and rule-set changes; set target via requires-python. In a uv workspace ruff
  misfiled the member package as third-party (I001); known-first-party fixes it (single src/ project is auto-detected).
- shadcn 4.x CLI is interactive unless base and preset are passed (-b/-p; choose them per 02-frontend-ui). It adds the `cn`
  package (shadcn-ui/cn). Output needs vp check --fix. Requires Tailwind v4 + the "@" alias first.
- Ports 5173/5199 are taken by other local dev servers on this machine; always --strictPort.

## Docs
viteplus.dev/guide/{run,cache,automatic-data-tracking,monorepo,check,commit-hooks,ci,troubleshooting,vitest-v5}
(viteplus.dev/config/run) · local copy: node_modules/vite-plus/docs · github.com/voidzero-dev/vite-plus/releases
orval.dev/docs/guides/react-query · orval.dev/docs/reference/configuration/output · fastapi.tiangolo.com/advanced/generate-clients/
docs.astral.sh/uv · docs.astral.sh/ruff · docs.astral.sh/ty (github.com/astral-sh/ty/docs/reference/configuration.md)
playwright.dev/docs/release-notes · playwright.dev/docs/getting-started-cli · github.com/dequelabs/axe-core-npm
github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/tool-reference.md · ui.shadcn.com/docs/installation/vite
~~~

### Evidence index (versions, V unless noted)
- npm registry JSON (21 Nov 2026):
  - vite-plus 1.7.0 (17 Nov), vitest 5.1.1, oxlint 1.94.0, typescript 7.0.2 (next 7.1.0-dev), orval 8.48.0 (14 Nov)
  - @hey-api/openapi-ts 0.99.0 (22 Jun), openapi-typescript 7.13.0 (11 Feb), @tanstack/react-query 5.108.2 (20 Nov)
  - @playwright/test 1.65.1 (13 Nov), @axe-core/playwright 4.14.0, @playwright/mcp 0.0.86, @playwright/cli 0.1.25
  - chrome-devtools-mcp 1.13.0, agent-browser 0.43.0, shadcn 4.23.0, tailwindcss 4.3.5, bun 1.4.5 (19 Nov)
- PyPI JSON: ruff 0.17.6 (19 Nov), ty 0.0.107 (18 Nov, Beta), pytest 9.2.0, fastapi 0.165.0 (18 Nov), uvicorn 0.54.0, starlette 1.10.0, uv 0.13.9, pyright 1.1.414, basedpyright 1.40.2, pyrefly 1.5.0, duckdb 2.0.1 (20 Nov).
- GitHub (via `gh api`): orval 6,645★/28 open; hey-api 5,599★/681 open; ty 20,132★; playwright-mcp 39,979★; chrome-devtools-mcp 58,686★; agent-browser 53,223★; setup-vp v1.22.0 (23 Oct); setup-uv v10.4.0 (20 Nov).
- Starlette httpx2 support: [release notes](https://github.com/Kludex/starlette/blob/main/docs/release-notes.md). Node 26.13.x = LTS "Lithium": [nodejs.org/dist/index.json](https://nodejs.org/dist/index.json). Ruff 0.17 breaking changes: [CHANGELOG](https://github.com/astral-sh/ruff/blob/main/CHANGELOG.md).
