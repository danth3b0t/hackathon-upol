# 02 · Frontend application stack and component reuse

Research date 2026-11-22 (registry data pulled 21–22 Nov 2026). Scope: React app stack, shadcn and other reusable components, app architecture, Czech formatting, tokens, accessibility, React Compiler. The map *internals* are covered in [03-map-rendering.md](03-map-rendering.md); this file covers only the React/shadcn surface around the map.
Tags: **V** = verified from a primary source I opened (link given). **M** = measured or tried locally (scratch in `/tmp/mvp-research-scratch/frontend-ui/`: `trial/web` = shadcn `-t vite`, `trial-vp` = the same after `vp migrate`, `rc/web` = the recommended recipe). **U** = unverified or second-hand.
Health numbers come from the npm registry and downloads API and from the GitHub API (stars, open issues, last push or release), all read 2026-11-21/22 (**V**).

## 1. Recommendation

1. **One React app `apps/web` in the vp monorepo, with its shadcn components local to the app** (`apps/web/src/components/ui`). Add no `packages/ui` until a second consumer exists. The map goes into `packages/map` as 03 proposes. Do not use `shadcn init --monorepo`, because it scaffolds Turborepo ([monorepo docs](https://ui.shadcn.com/docs/monorepo), **V**), which conflicts with `vp`.
2. **shadcn CLI `shadcn@4.23.0`** (2026-10-27, 19.2M downloads/week, 128.7k★). Options: base **Base UI** (`-b base`, `@base-ui/react@1.9.0`), style `nova`, `tailwindcss@4.3.5` with `@tailwindcss/vite@4.3.5`, the `cn@0.5.2` helper, and `package.json#imports` aliases (`#components/*`).
   - Base UI has been shadcn's default since 2 Jul 2026 ([changelog](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2026-07-base-ui-default.mdx), **V**).
   - The recipe was tried end-to-end with `vp check` and `vp build` green (**M**, recipe in §8).
3. **Use Base UI, not Radix: the Radix flavour still installs `vaul` for Drawer and `sonner` for toasts** (registry `bases/radix/ui/_registry.ts`, **V**). vaul's README says "This repo is unmaintained", and its last release, 1.1.2, was on 2024-12-14 ([repo](https://github.com/emilkowalski/vaul), **V**). The Base UI flavour has a maintained Drawer and Toast.
4. **Phone bottom sheet: shadcn `Drawer`, which wraps Base UI Drawer**. Drawer changes appear in Base UI release notes from v1.2.0 (Feb 2026) onward. Set `modal={false}`, `disablePointerDismissal`, `snapPoints={["120px","420px","780px"]}` (the values in design.pen) and a controlled `open` that stays true.
   - The non-modal behaviour, click-through to the map and snapping up through all three snap points worked (**M**).
   - The docs state the non-modal and snap-point APIs ([Base UI Drawer](https://base-ui.com/react/components/drawer), **V**).
5. **Calendar and dates: shadcn `Calendar`**, which is `react-day-picker@10.0.2` (2026-09-30, 53.8M/week) plus `date-fns@4.4.0`.
   - Pass `locale={cs}` from `react-day-picker/locale`. Use `modifiers` for days with another closure, a custom `DayButton` for the dot and "+1", and `labels.labelDayButton` for the accessible count.
   - Czech month and weekday names rendered (**M**). The v10 notes are [here](https://github.com/gpbl/react-day-picker/releases/tag/v10.0.0) (**V**).
6. **3-step wizard and status timeline: the Dice UI `@diceui/stepper` and `@diceui/timeline` registry items** (Base UI build, MIT, 2.1k★, pushed 2026-11-21). Both install through the shadcn CLI without config. The timeline has `data-status=completed|active|pending` and `role=list`, and the stepper sets `aria-current="step"` (**M**).
7. **Map wrapper: none.** Port the prototype's `MapStage` and `MapModule` as 03 recommends, and render overlays as children built from shadcn parts.
   - Use mapcn only as markup reference. Adopted, it would be a 2,763-line copied file, and oxlint's React Compiler rules flag `refs`/`immutability` in it (**M**).
   - Also rejected: `@vis.gl/react-maplibre@8.1.3`.
8. **Router: `@tanstack/react-router@1.170.46` with code-based routes.** Search params typed with Zod 4 schemas passed straight to `validateSearch` ([docs](https://tanstack.com/router/latest/docs/framework/react/guide/search-params), **V**) hold all shareable state: tab, date, hour, map mode, result view, closure id and the draft's segment ids. This replaces nuqs.
9. **Server state: `@tanstack/react-query@5.108.2`** (2026-11-20, 92M/week).
   - Use `useMutation` to submit a job and `useQuery` with a function `refetchInterval` to poll it.
   - The query `signal` aborts the fetch ([cancellation](https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation), **V**). "Zrušit" still needs a server-side cancel endpoint (backend researcher).
10. **Client state:** use React state plus the stage's `useSyncExternalStore` hooks (hover, readout). Add `zustand@5.1.0` only when a second cross-tree consumer appears.
11. **Forms: `react-hook-form@7.92.0`, `@hookform/resolvers@7.0.8` and `zod@4.6.7`, rendered with shadcn `Field`.** RHF has 68M downloads a week and only 11 open issues.
    - Use `useWatch`, never `watch()`: under React Compiler, `watch` can render stale values ([RHF docs](https://react-hook-form.com/docs/useform/watch), **V**).
12. **Czech formatting:** use `Intl` (`cs-CZ`) and date-fns 4, which is already a dependency of the calendar, in one `format.ts`.
    - **Do not use Temporal in the UI.** Safari 27.2, the current release, lacks it; only 27.3, still in beta, has it ([@mdn/browser-compat-data 8.1.10](https://www.npmjs.com/package/@mdn/browser-compat-data), **V**).
    - Several formatting outputs need correction; see the gotchas in §5 (**M**).
13. **Icons and font.**
    - Icons: `lucide-react@1.77.0`. design.pen uses lucide for all 170 icon instances, and all 38 distinct UI names exist in 1.77.0 (**M**).
    - Font: the stack `Helvetica, Arial, "Arimo Variable", sans-serif` follows PROMPT's "Arial, Helvetica on Mac". Self-host `@fontsource-variable/arimo@5.3.0` (latin plus latin-ext) for Android and Linux, which lack Arial. Arimo is the `$font` variable in design.pen.
14. **React Compiler: on, with the native path `react({ compiler: true })`** (`@vitejs/plugin-react@6.3.0` plus `oxc-transform-react@~0.156.0`).
    - It compiled 42 memo sites, added +24 kB raw and kept the build at about 0.3 s (**M**).
    - The plugin README labels it experimental. The fallback is the Babel preset with `babel-plugin-react-compiler@1.0.0` ([README](https://github.com/vitejs/vite-plugin-react/tree/main/packages/plugin-react#react-compiler), **V**).
    - Turn on oxlint's `react` plugin, which carries the 22 React Compiler rules ([oxc blog](https://oxc.rs/blog/2026-08-18-react-compiler-support), **V**).
15. **Toasts: shadcn `Toast`, which wraps Base UI Toast.** `priority: "low"` is polite; `"high"` is urgent and matches the design's `role=alert` error toast ([Base UI Toast](https://base-ui.com/react/components/toast), **V**). Don't add sonner.

**Pins:** react/react-dom 19.3.1 · typescript 7.0.2 · shadcn 4.23.0 · @base-ui/react 1.9.0 · @base-ui/utils 0.5.0 (Dice UI imports it) · tailwindcss and @tailwindcss/vite 4.3.5 · tw-animate-css 1.4.0 · cn 0.5.2 · class-variance-authority 0.7.1 · react-day-picker 10.0.2 · date-fns 4.4.0 · lucide-react 1.77.0 · @tanstack/react-router 1.170.46 · @tanstack/react-query 5.108.2 · react-hook-form 7.92.0 · @hookform/resolvers 7.0.8 · zod 4.6.7 · @fontsource-variable/arimo 5.3.0 · @vitejs/plugin-react 6.3.0 · oxc-transform-react 0.156.x · vite-plus: the monorepo owner picks the version (npm latest is 1.7.0, 2026-11-17; the global `vp` is 1.5.0).

## 2. Component mapping (design.pen → existing component)

"sh" means `vp dlx shadcn@4.23.0 add <name>` (Base UI flavour). Health is **V** from npm and GitHub. **Every shadcn nova control needs the 44 px sizing and the focus-ring edit in §4.**

| Design element (pen id) | Use | Install | Health | Gaps / care |
|---|---|---|---|---|
| Tlačítko primary / secondary / tertiary / destructive (okA36) | shadcn `Button` (Base UI Button), variants `default` / `outline` / `ghost` / `destructive` | sh `button` | shadcn 4.23.0, Base UI 1.9.0 (2026-10-09, 32.3M/week, 11.5k★, 483 open issues) | Nova default is `h-8` (32 px) → `h-11`. Destructive is a tinted fill → restyle per pen. For disabled buttons that carry a tooltip, use `focusableWhenDisabled`. |
| Stavový štítek ×5, Časový štítek ×3, Štítek původu (va6Y0, enTUm, qXJMX) | `Badge` + cva variants `draft/pending/approved/rejected/withdrawn` using the status tokens; provenance as small text | sh `badge` | — | Colour plus text always. 12 px bold. |
| KPI řádek běžný / varování / nula (t3mqWl) | `Item` row: label left, value right, `tabular-nums text-2xl font-bold`; the warning variant uses `Alert` | sh `item alert` | — | At most 3 KPIs. Unit separated by a non-breaking space (NBSP). |
| Záhlaví skupiny + Řádek úseku (J1oPJ2, D0TdJ) | `ItemGroup` > header + `Item` with `ItemActions` icon Button "Odebrat úsek" (aria-label) | sh `item` | — | Row hover/focus → map highlight via the stage. After removal, move focus to the next row. |
| Banner konfliktu (F92HV) | `Alert` + `AlertAction` (Button link "Zobrazit") | sh `alert` | — | — |
| Časová osa stavu (fTDE2) | `@diceui/timeline` | sh `@diceui/timeline` | Dice UI MIT, 2.1k★, 36 open issues, pushed 2026-11-21 | Provenance only on the decision step. 769 lines copied into the repo. |
| Kroky návrhu (SmkeE) | `@diceui/stepper`, list part only (`StepperList/Item/Trigger/Indicator/Title`) | sh `@diceui/stepper` | same | Imports `@base-ui/utils` (0.x internals): pin it to 0.5.0. Triggers render 28 px → 44 px. Done step = clickable, future = disabled. |
| Průběh výpočtu (iZ7c4) | `Progress` (`value={null}` = indeterminate) + Button "Zrušit" + elapsed `m:ss` in `role="status"` | sh `progress` | — | Reduced motion: no animated bar, only text plus stepwise value. Panel locked, map readable. |
| Textové pole ×5 states (iZfrM) | `Field` > `FieldLabel` + `Input` + `FieldDescription` + `FieldError` | sh `field input` | — | `aria-invalid` drives the error style. Input `h-8` → `h-11`. |
| Pole jen pro čtení, Víceřádkové pole (l37Wd, iGi6M) | `Field` + plain text (not a disabled input); `Textarea` | sh `textarea` | — | — |
| Přepínač radio, Zaškrtávací pole (J1EYeh, Bg280) | `RadioGroup`, `Checkbox` inside `Field orientation="horizontal"` | sh `radio-group checkbox` | — | Controls are 16 px. Make the whole label row `min-h-11`. |
| Toast úspěch / info / chyba (ouOro) | `Toast`: `toast.add({title, type, priority})`; error has `actionProps` "Zkusit znovu" | sh `toast` | — | Success/info `priority:"low"`, error `"high"`. F6 reaches the toast region. |
| Prázdný stav (uufKI) | `Empty` | sh `empty` | — | — |
| Tooltip (GvlJt) | `Tooltip` + the same text as visually hidden `aria-describedby` | sh `tooltip` | — | Base UI tooltips are visual-only ([docs](https://base-ui.com/react/components/tooltip), **V**), so the design's aria-describedby is ours to add. |
| Profil 44×44 (dBT3D) | `Avatar` initials + `DropdownMenu` with a radio group (demo role switch); signed-out state = "Přihlásit se" | sh `avatar dropdown-menu` | — | Visible label = accessible name. |
| Segmentový přepínač Plán / Uzavírky / Podklady (G9OA5W) | `Tabs` `variant="line"`, active indicator 3 px `bg-brand-red`, optional count `Badge` | sh `tabs` | — | Value bound to the router search param `tab`. Tabs are `h-8` → 44. |
| Přepínač výsledku Celkový provoz / Změna / Objížďky (nWSIO) | `Tabs` (panel content and map layer change together) | sh `tabs` | — | — |
| Přepínač režimu mapy, desktop + phone chip row (TkOVP) | `ToggleGroup` (single) | sh `toggle-group` | — | Base UI value is always an array (`["doprava"]`) (**M**). Phone: `overflow-x-auto`. Items 32 px → 44. |
| Panel – plovoucí 380×968 (fmdzP) | `Card` + `ScrollArea`: `absolute right-4 inset-y-4 w-[380px]`, 4 px brand bar | sh `card scroll-area` | — | Use React 19 `<Activity>` to keep hidden tabs' state (the review's "don't lose the plan"). |
| Spodní panel telefonu 120/420/780 (pQI5n) | `Drawer`: `modal={false} disablePointerDismissal snapPoints`, `open` controlled true, `showSwipeHandle` | sh `drawer` | Base UI Drawer: 14 open title issues incl. #4541 "Dismissible prop" | No built-in "never dismiss" yet → ignore `onOpenChange(false)`. Swipe-down from full not verified (**M** inconclusive). Map controls follow `onSnapPointChange`. iOS needs `body{position:relative}` ([shadcn drawer](https://ui.shadcn.com/docs/components/base/drawer), **V**). |
| Ovládání mapy (r3lXm) | `ButtonGroup orientation="vertical"` (zoom) + `ToggleGroup` 2D/3D + `Switch` "3D budovy" + `Tooltip` reason | sh `button-group toggle-group switch tooltip` | — | 44×44. Disabled below z14 → `focusableWhenDisabled` so the reason is reachable (03 §SHADCN OVERLAYS). |
| Posuvník hodiny + date button (fyq2c) | `Popover` + `Calendar` behind a date `Button`; `Slider` 0–23 step 1 + tick labels | sh `popover calendar slider` | — | Base UI `Slider` has Home/End/arrows (**V** source). shadcn's wrapper doesn't forward `getAriaValueText` to the Thumb → edit `slider.tsx` (**M**: `aria-valuetext` was null). Thumb is 12 px → `after:-inset-4`. |
| Kalendář + Den kalendáře (jpTj2, PAlXY) | `Calendar` with `locale={cs}`, `weekStartsOn={1}`, `modifiers`, custom `DayButton` (dot, "+1"), `footer` = "Po 3. 5. platí i: …" | sh `calendar` | rdp 10.0.2, 6.9k★, 25 open issues | Cell `--cell-size: --spacing(7)` (28 px) → 44. Weekday names come out lowercase ("po") → `capitalize`. v10 removed `fromDate/toDate` etc. |
| Den v týdnu / Dny uzavírky strip 7×44×60 (ec1px, O2v4HW) | `ToggleGroup` single, 7 items, disabled out-of-term items with line-through, dot via `::after` | sh `toggle-group` | — | Count only in the aria-label. |
| Termín od–do + Dny Po–Ne + denní okno (D-05) | `Popover` + `Calendar mode="range"`; `ToggleGroup multiple` Po…Ne (default all); two `NativeSelect` for hours 0:00–24:00 | sh `native-select` | — | Hour selects match the model's 1-hour resolution and work on phones. |
| Časový rozsah, planner (GXhRQ, 640 px) | `Slider` with 2 thumbs (step = 1 day, `largeStep={7}` → PageUp/PageDown = week) + a CSS-grid row of weekly bars (buttons filter the list) | sh `slider` | — | Small custom part (~40 lines). No chart library: "no charts as primary content". |
| Hledání ulice "Najít ulici" | `Combobox` (Base UI) with `onItemHighlighted` (`reason==="keyboard"` → map preview), `ComboboxGroup` per street | sh `combobox` | — | Arrow-key preview worked (**M**). Use `Intl.Collator("cs",{usage:"search",sensitivity:"base"})` or NFD-strip; the sort collator does not fold ř (**M**). |
| Karta úseku 280 px, non-interactive (oNJGm) | shadcn `Card` positioned at `map.project(lngLat)` (03's plan). Alternative: Base UI `Popover` positioner with a `VirtualElement` anchor for flip/collision. Phone: same content in the Drawer at the half snap | sh `card` (`popover`) | — | Never a Tooltip (visual-only). The SR text comes from the stage readout. Esc closes and returns focus. |
| Legenda 256 px (Jarr4) | `Card` + `<ul>` of swatches and words | sh `card` | — | Phone: `Collapsible`. |
| Odznak objížďky, Datový čip (zPJH9, Y4zLSd) | Map: symbol layer / Marker portal (03). Panel: `Badge` | — | — | — |
| Dialog D-11 Zaznamenat rozhodnutí | `Dialog` + `RadioGroup` + `Field`s + `Input type=file` | sh `dialog` | — | — |
| Loading / errors D-20b–e | `Skeleton`, `Alert` + "Zkusit znovu" | sh `skeleton` | — | — |

## 3. Architecture notes

- **Routes (code-based):** `/` (map shell; panel tab and the rest in search) and `/uzavirky/$closureId` (detail D-10/D-12). Search schema: `tab, date (z.iso.date()), hour 0–23, mode, view, seg[]`, each with `.catch(default)` so a bad URL never errors. Prefer `createHashHistory()` if the demo host has no SPA rewrite (the prototype used hash links).
- **State placement:** shareable → URL. Server data → Query (static JSON with `staleTime: Infinity`). Map hover/readout → the stage's external store. Form draft → RHF, written to the URL on step change.
- **Live result:** when a job finishes, put the summary in a persistent `<p role="status">` in the panel ("Výpočet dokončen. Zdržení navíc +412 voz·h."). Move focus to the result heading (`tabIndex={-1}`) only if focus is still on the run button (07-ui-ux-review resolution).
- **Lazy loading:** use `lazy()` for the Calendar popover (react-day-picker + date-fns), the Dialog and the Podklady screens. The trial bundle with ~35 components was 607 kB raw (**M**).

## 4. Accessibility: what is covered and what needs care

| Requirement (99 Poznámky) | Covered by | Needs care |
|---|---|---|
| Touch targets ≥ 44 px | — | Nova sizes are below 44: button `h-8`, input `h-8`, toggle `h-8`, tabs `h-8`, calendar cell 28 px, checkbox 16 px, slider thumb 12 px (**M**). One sweep in `components/ui` to `h-11` / `size-11` / `--cell-size: --spacing(11)`. design.pen's own calendar day is 40×40; the dev note says 44, so use 44. |
| Focus ring 2 px #27318A + 2 px white offset | `--ring` token | Nova uses `focus-visible:ring-3 ring-ring/50` (**V** source) → replace with `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-white` everywhere, plus a base `:focus-visible` outline for non-shadcn elements. |
| Keyboard path search → preview → select → form → compute → result | Base UI Combobox (arrows, Enter), Stepper (arrows), Slider (arrows, PageUp/PageDown, Home/End), RHF + Field | A skip link to the panel; focus after removing a row; Esc on the segment card. |
| aria-live on computation finished | Base UI Toast (`priority`) | Our own `role=status` paragraph plus heading focus. Don't announce twice (toast *and* status): use `priority:"low"` with a title only, or skip the toast on desktop. |
| Reduced motion | tw-animate-css respects nothing by default | Global `@media (prefers-reduced-motion: reduce)` that zeroes transitions and animations. `Progress` without animation. `map.jumpTo` instead of `flyTo`. Drawer snaps still move (instantly). |
| Visible label = accessible name | Field/Label, Tabs, ToggleGroup | Icon-only buttons need `aria-label` equal to the tooltip text. |
| Tooltip on disabled "Zaznamenat rozhodnutí" | Base UI Button `focusableWhenDisabled` (**V**) | Tooltips are visual-only → also render the reason as `aria-describedby` text. |

## 5. Alternatives considered

| Option | Verdict | Why | Evidence |
|---|---|---|---|
| shadcn Radix base (`-b radix`, radix-ui 1.8.1) | Rejected | Drawer = vaul (unmaintained), toast = sonner. Base UI is the default and gets every new component. | **V** [changelog](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2026-07-base-ui-default.mdx), registry `_registry.ts` |
| shadcn React Aria base (`-b aria`, react-aria-components 1.22.1) | Viable, not chosen | Strongest a11y pedigree, but the newest base (17 Jul 2026), and community registries (Dice UI, mapcn) target base/radix. | **V** [changelog](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2026-07-react-aria.mdx) |
| vaul 1.1.2 | Rejected | "This repo is unmaintained". Last release 2024-12-14. | **V** [repo](https://github.com/emilkowalski/vaul) |
| react-modal-sheet 5.7.0 | Fallback for the sheet | Maintained (2026-11-07, 1.2k★, 26 open issues), Apple-Maps-style snap sheets, but needs `motion` and its own styling. | **V** [repo](https://github.com/Temzasse/react-modal-sheet) |
| Silk (@silk-hq/components 0.10.3) | Rejected | Licence "SEE LICENSE FILE" → proprietary terms. | **V** unpkg LICENSE |
| sonner 2.0.8 | Not needed | Maintained, but would be a second toast system next to Base UI Toast. | **V** npm |
| cmdk 1.1.1 (shadcn Command) | Not needed | Last release 2025-03-14. Base UI Combobox has keyboard highlight callbacks. | **V** npm, [Base UI Combobox](https://base-ui.com/react/components/combobox) |
| mapcn (registry, MIT, 12.4k★) | Reference only | Single 2,763-line file. CARTO basemap defaults. Each component owns a map. Compiler lint flags (**M**). | **V** [repo](https://github.com/AnmolSaini16/mapcn), 03 |
| @vis.gl/react-maplibre 8.1.3 | Rejected | Would sit on top of the proven stage without removing code. | **V** npm, 03 |
| React Router 8.5.2 (declarative/data mode) | Rejected | Fine, but search params are untyped strings (needs nuqs). v8 brings no SPA advantage here. | **V** [v8 changelog](https://github.com/remix-run/react-router/blob/main/CHANGELOG.md#v800) |
| nuqs 2.10.3 | Not needed | TanStack Router `validateSearch` covers it. | **V** npm |
| Zustand 5.1.0 / TanStack Store 0.11.2 | Deferred | No second cross-tree consumer yet. TanStack Store is pre-1.0. | **V** npm |
| TanStack Form 1.33.5 | Alternative | Standard Schema native and compiler-safe, but v2 is in alpha (2026-10-23) and it has 10× fewer users than RHF. | **V** npm, [releases](https://github.com/TanStack/form/releases) |
| valibot 1.5.0 | Alternative | Smaller bundle; Zod 4 is what the shadcn, TanStack and RHF docs show. | **V** npm |
| Temporal (+ temporal-polyfill 1.0.8) | Rejected for UI | Safari 27.2 lacks it (27.3 beta). A polyfill adds weight for no gain over date-fns. | **V** BCD 8.1.10 |
| @stepperize/react 9.0.0 | Alternative | Headless logic only (1.6k★, 0 open issues); we would still write the markup. | **V** npm, GitHub |
| shadcn `init -t vite` template | Rejected as the start point | Brings ESLint + typescript-eslint + Prettier + TS 6. `vp migrate` fails with "typescript-eslint does not support TS 7.0" (**M**). | **M** `trial-vp` |
| React Compiler via Babel (`reactCompilerPreset`) | Fallback | Stable (1.0.0) but adds Babel to a Rolldown build. | **V** plugin-react README |
| Geist font (shadcn default) | Removed | Not the brand. | — |

## 6. Open questions for the user

1. **Primitive library:** Base UI (default) or Radix? *Default: Base UI.* Radix would bring back vaul.
2. **Font on Android/Linux:** self-host Arimo (≈ 2 woff2 subsets, latin + latin-ext) or accept Roboto/DejaVu there? *Default: self-host Arimo.*
3. **Calendar day size:** design.pen draws 40×40, the dev note says 44 px targets. *Default: 44 (grid 7 × 44 = 308 px inside a 348 px panel column).*

## 7. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Base UI Drawer edge cases (no `dismissible` prop, #4541; drawer issues open on iOS/Android) | Controlled `open`; test swipe on a real iPhone and an Android in the first hour. If it fails, swap only `drawer.tsx` for react-modal-sheet 5.7.0. |
| Re-running `shadcn add` overwrites our 44 px and focus edits | Never use `--overwrite`. Check upstream with `add <x> --diff`. Keep the sizing edits in one commit. |
| Dice UI imports `@base-ui/utils` 0.x internals | Pin `@base-ui/utils` to the version `@base-ui/react` depends on (0.5.0 for 1.9.0) and bump both together. |
| Native React Compiler is experimental | `logDiagnostics` in dev. `"use no memo"` for any component that misbehaves. Switch to the Babel preset with one line. |
| RHF `watch()` + compiler = stale UI | Ban `watch` in review; use `useWatch`/`subscribe`. |
| `vp create`/`vp migrate` picks pnpm without a lockfile (**M**) | Pass `--package-manager bun`; keep `bun.lock`. |
| ICU differences across browsers in Intl output | Unit-test `format.ts` against literal expected strings; run E2E in Chromium and WebKit. |
| Third-party registry code (Dice UI) is copied in unreviewed | `add --dry-run --view` first; the code is committed and reviewed like ours. |
| Map colours needed in both CSS and MapLibre (no CSS vars in GL styles) | One `tokens.ts` for map colours (map owner) + CSS vars for UI, both copied from `design.pen` `variables`. Add a small test that diffs them against the pen file. |

## 8. Expert context pack

```text
FRONTEND EXPERT PACK · Plánovač uzavírek · Olomouc · verified 2026-11-22
SCOPE  apps/web (React SPA). Map engine lives in packages/map (see 03-map-rendering.md); you own everything
       around it. Design source: design.pen (pen.dev JSON 2.25) — parse with python json, never read whole.
       Read frame "99 Poznámky pro vývoj" first. IGNORE DESIGN.md. Copy is Czech; no "live", no AI wording.

PINS   react/react-dom 19.3.1 · typescript 7.0.2 · vite-plus (repo pin) · @vitejs/plugin-react 6.3.0
       oxc-transform-react ~0.156.0 · tailwindcss + @tailwindcss/vite 4.3.5 · tw-animate-css 1.4.0 · cn 0.5.2
       shadcn CLI 4.23.0 (dlx only) · @base-ui/react 1.9.0 · @base-ui/utils 0.5.0 · react-day-picker 10.0.2
       date-fns 4.4.0 · lucide-react 1.77.0 · @tanstack/react-router 1.170.46 · @tanstack/react-query 5.108.2
       react-hook-form 7.92.0 · @hookform/resolvers 7.0.8 · zod 4.6.7 · @fontsource-variable/arimo 5.3.0

SCAFFOLD (measured standalone; inside the monorepo run from apps/)
  vp create vite --no-interactive --no-git --no-agent --no-editor --no-hooks --package-manager bun -- web --template react-ts
  cd web && vp add tailwindcss@4.3.5 @tailwindcss/vite@4.3.5 && vp add -D oxc-transform-react@~0.156.0
  package.json: "imports": {"#components/*":"./src/components/*.tsx","#lib/*":"./src/lib/*.ts","#hooks/*":"./src/hooks/*.ts"}
  src/index.css: @import "tailwindcss";   vite.config.ts (from "vite-plus"):
    plugins: lazyPlugins(() => [react({ compiler: true }), tailwindcss()])
  vp dlx shadcn@4.23.0 init -b base -p nova -y --no-rtl      # writes components.json (style base-nova)
  vp dlx shadcn@4.23.0 add button badge card item alert field input textarea native-select radio-group checkbox \
     tabs toggle-group switch button-group slider calendar popover combobox tooltip dropdown-menu avatar dialog \
     drawer toast progress spinner skeleton empty scroll-area collapsible separator kbd
  vp dlx shadcn@4.23.0 add @diceui/stepper @diceui/timeline   # namespaces resolve via ui.shadcn.com/r/registries.json
  vp add @tanstack/react-router@1.170.46 @tanstack/react-query@5.108.2 react-hook-form@7.92.0 \
     @hookform/resolvers@7.0.8 zod@4.6.7 @fontsource-variable/arimo@5.3.0
  vp remove @fontsource-variable/geist ; delete the dark-mode ThemeProvider/.dark block (light only, color-scheme: light)
  vp check --fix && vp check && vp build
  Lint block in root vite.config.ts: plugins ["eslint","typescript","unicorn","oxc","react","jsx-a11y"]
  (setting plugins replaces defaults; "react" carries rules-of-hooks + 22 React Compiler rules).
  Inspect before writing: shadcn add <x> --dry-run | --diff | --view. Never --overwrite (keeps a11y edits).
  Do NOT use: shadcn init -t vite (ESLint/TS6 template breaks vp migrate on TS 7), shadcn --monorepo (Turborepo).

SHADCN 2026 IDIOMS
  Base UI composition uses render, not asChild:  <DialogTrigger render={<Button variant="outline" />}>Otevřít</DialogTrigger>
  cn comes from the "cn" package (lib/utils.ts re-exports). Docs per component: vp dlx shadcn@4.23.0 docs <name>
  ToggleGroup value is ALWAYS an array: value={[mode]} onValueChange={(v) => v[0] && setMode(v[0])}
  Tabs: <TabsList variant="line">; style the active indicator 3px bg-brand-red.
  Drawer (phone sheet):
    <Drawer open onOpenChange={() => {}} modal={false} disablePointerDismissal showSwipeHandle
      snapPoints={["120px","420px","780px"]} snapPoint={snap} onSnapPointChange={setSnap}>
  Add body{position:relative} (iOS overlay). Map controls offset from snap. No "dismissible" prop (base-ui#4541).
  Toast: toast.add({ title, type:"success"|"info"|"error", priority:"low"|"high", actionProps:{children:"Zkusit znovu", onClick} })
  Combobox: items + onItemHighlighted={(v, d) => d.reason === "keyboard" && preview(v)}; group by street.
  Slider: thumb a11y text needs getAriaValueText ON THE THUMB — edit components/ui/slider.tsx to forward it:
    getAriaValueText={(_, v) => `${v}:00`}; range scrubber: two thumbs, step 1 (day), largeStep 7 (PgUp/PgDn).
  Calendar: import { cs } from "react-day-picker/locale"; <Calendar locale={cs} weekStartsOn={1} modifiers={{ jina: days }}
    components={{ DayButton }} labels={{ labelDayButton: (d, m) => … "platí i 1 další uzavírka" }} footer={…}/>
    v10 removed fromDate/toDate/fromMonth/initialFocus → hidden={{before}}, startMonth/endMonth, autoFocus.
  Tooltip = visual only: also render the text as aria-describedby. Disabled+tooltip: Button focusableWhenDisabled.
  Dice UI stepper: use StepperList/Item/Trigger/Indicator/Title only; pin @base-ui/utils with @base-ui/react.

TOKENS → CSS (src/index.css; values from design.pen "variables")
  :root{ --radius:.5rem; --background:#fff; --foreground:#1A1A1A; --card:#fff; --card-foreground:#1A1A1A;
    --popover:#fff; --popover-foreground:#1A1A1A; --primary:#D0151A; --primary-foreground:#fff;
    --secondary:#F0F0F0; --secondary-foreground:#1A1A1A; --muted:#F7F7F7; --muted-foreground:#5E5E5E;
    --accent:#F0F0F0; --accent-foreground:#1A1A1A; --destructive:#D0151A; --border:#E3E3E3;
    --input:#858585; --ring:#27318A; --brand-red:#F41E1F; --link:#27318A;
    --status-draft:#4A4A4A; --status-draft-bg:#EFEFEF; --status-pending:#8A5A00; --status-pending-bg:#FFF4D6;
    --status-approved:#1E6B3A; --status-approved-bg:#E3F2E8; --status-rejected:#B3141A; --status-rejected-bg:#FDE8E8;
    --status-withdrawn:#5E5E5E; --status-withdrawn-bg:#F0F0F0;
    --traffic-1:#2E9A4B; --traffic-2:#B35F00; --traffic-3:#9C2F22; --traffic-4:#561010;   /* legend swatches */
    --impact-less-strong:#1D5A9E; --impact-less-mild:#3F86C6; --impact-zero:#BDBDBD;
    --impact-more-mild:#C2620A; --impact-more-strong:#8A3B00; --detour:#3C3C3B; }
  @theme inline{ --font-sans: Helvetica, Arial, "Arimo Variable", ui-sans-serif, sans-serif;
    --radius-sm:4px; --color-brand-red:var(--brand-red); --color-link:var(--link);
    --color-status-pending:var(--status-pending); --color-status-pending-bg:var(--status-pending-bg); …(same for all)
    --shadow-float:0 4px 16px #0000001F; }
  import "@fontsource-variable/arimo" (unicode-range → only latin/latin-ext load). Body: font-variant-numeric: tabular-nums.
  Type scale = Tailwind defaults: text-xs 12 · text-sm 14 · text-2xl 24 (KPI). Spacing 4/8/12/16/24/32/48 = 1/2/3/4/6/8/12.
  Rules: #F41E1F only logo, 4px bar, tab indicator, ≥24px; #737373 text only on pure white (use #5E5E5E elsewhere);
  #A2A2A2/#E3E3E3 decorative only; essential borders #858585. Brand reds never in map data.
  Map colours for MapLibre live in a TS module (GL styles can't read CSS vars); keep it equal to the pen values.

A11Y SWEEP (do once, right after add; nova defaults measured too small)
  Button h-8→h-11, icon size-8→size-11; Input h-8→h-11; Toggle/Tabs h-8→h-11; Calendar [--cell-size:--spacing(11)];
  Slider thumb after:-inset-4; Checkbox/Radio rows min-h-11.
  Focus: replace "focus-visible:ring-3 focus-visible:ring-ring/50" →
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-white";
  base: :focus-visible{outline:2px solid var(--ring);outline-offset:2px}.
  @media (prefers-reduced-motion: reduce){*,::before,::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}
  JS: const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches → jumpTo, no FlowMotion, static progress.
  Result: <p role="status"> summary; focus result heading (tabIndex -1) only if focus is on the run button.
  Segment card: non-interactive, same content on hover/focus/tap; Esc closes + returns focus; no IDs/coords.

ROUTER + DATA
  const search = z.object({ tab: z.enum(["plan","uzavirky","podklady"]).catch("plan"),
    date: z.iso.date().catch(DEFAULT_DATE), hour: z.coerce.number().int().min(0).max(23).catch(7),
    mode: z.enum(["doprava","planovane"]).catch("doprava"), view: z.enum(["celkovy","zmena","objizdky"]).catch("celkovy"),
    seg: z.array(z.string()).catch([]) })
  createRootRoute({ validateSearch: search })  // Zod 4 schema directly, no adapter. Route /uzavirky/$closureId.
  navigate({ search: (s) => ({ ...s, hour: 8 }) }). Static host without rewrites → createHashHistory().
  Query: useQuery({ queryKey:["job",id], queryFn:({signal}) => getJob(id,{signal}), enabled:!!id,
    refetchInterval:(q) => q.state.data?.status === "running" ? 1000 : false }). Static JSON: staleTime: Infinity.
  Forms: useForm({ resolver: zodResolver(schema) }) + shadcn Field; useWatch, never watch() (React Compiler).
  Keep hidden panel tabs alive with <Activity mode={tab===x?"visible":"hidden"}> (React 19.2+).

CZECH FORMATTING (src/lib/format.ts; outputs measured in Node 26 ICU)
  date  new Intl.DateTimeFormat("cs-CZ").format(d) → "3. 5. 2027" (plain spaces → swap to \u00A0)
  weekday {weekday:"short"} → "po" lowercase → capitalise → "Po 3. 5. 2027"; month {month:"long"} → "květen 2027"
  RANGE: formatRange with year gives "03.05.2027 – 28.05.2027" ✗ → compose "3. 5. – 28. 5. 2027" yourself
  time {hour:"numeric",minute:"2-digit"} → "7:00"; windows "7:00–18:00" with en dash, no spaces
  numbers NumberFormat("cs-CZ") → "1 234,5" (group = U+00A0 ✓); negatives use "-" U+002D → replace with "−" U+2212;
    signDisplay:"exceptZero" → "+412"; unit: `${n}\u00A0voz/h`, "voz·h" (U+00B7), "km/h", "18,4 km"
  elapsed: DurationFormat digital gives "00:24" ✗ → `${m}:${String(s).padStart(2,"0")}` → "0:24"
  sort street names: new Intl.Collator("cs").compare ("ch" after "h"); search: Collator("cs",{usage:"search",
    sensitivity:"base"}) or s.normalize("NFD").replace(/\p{M}/gu,"") (default sort collator does NOT fold ř)
  No Temporal (Safari 27.2 lacks it). date-fns 4 for week math: startOfWeek(d,{weekStartsOn:1}), eachDayOfInterval.

REACT COMPILER
  On via react({ compiler: true }) (+oxc-transform-react peer, range >=0.152 <0.157 for plugin-react 6.3.0).
  Experimental → fallback: vp add -D @rolldown/plugin-babel @babel/core babel-plugin-react-compiler@1.0.0;
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })]. Opt a component out with "use no memo".
  oxlint react/* compiler rules flag refs-in-render & mutation; fix or opt out, don't silence globally.

DOCS
  shadcn: https://ui.shadcn.com/docs/components (Base UI tab) · /docs/cli · /docs/theming · /docs/package-imports
          /docs/components/base/drawer · /docs/components/base/toast · /docs/forms/react-hook-form · /docs/directory
  changelog (raw mdx): https://github.com/shadcn-ui/ui/tree/main/apps/v4/content/docs/changelog
  Base UI: https://base-ui.com/react/components/{drawer,combobox,slider,tabs,toggle-group,toast,tooltip,popover}
  Dice UI: https://www.diceui.com/docs/components/base/stepper · …/timeline
  DayPicker v10: https://daypicker.dev · upgrade https://daypicker.dev/upgrading
  TanStack Router search params: https://tanstack.com/router/latest/docs/framework/react/guide/search-params
  TanStack Query: https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation
  RHF + compiler: https://react-hook-form.com/docs/useform/watch · https://react-hook-form.com/docs/usewatch
  React Compiler: https://react.dev/learn/react-compiler · plugin-react README "React Compiler" section
  Oxlint React Compiler rules: https://oxc.rs/blog/2026-08-18-react-compiler-support
  Vite+: https://viteplus.dev/guide/create · /guide/lint · /guide/monorepo
  WCAG 2.2: https://www.w3.org/TR/WCAG22/
```
