# Koordinace uzavírek · Olomouc

**OpenDesign prototype brief and visual specification · 21 November 2026**

Design for the transport planner sitting across a table from a road manager and a transit scheduler. The planner needs to point to two dates, one junction and the evidence for moving a job. The defining image of the product is a **street atlas above a works calendar**, with a junction diagram one click away. The calendar establishes when two jobs coincide. The map establishes where they are. The modeled comparison establishes what might change.

## Paste into OpenDesign

> Build a runnable Czech-language desktop and mobile prototype of **Koordinace uzavírek · Olomouc**. Follow this DESIGN.md and use the accompanying olomouc-centre.geojson as local geometry. Begin inside the working plan for June 2027. Show Palackého and tř. Svobody on a quiet, labelled street map, their Gantt bars on one common calendar, and the five-day overlap selected. Let the user create B from A, move tř. Svobody by seven days, verify the unchanged work duration and later finish, and recalculate the bundled demonstration results. Link the comparison to the west approach of náměstí Národních hrdinů. At 07:30, show a local traffic queue against a dimensioned storage limit. Let the user return to the same city view, inspect the uncertainty, and export a meeting brief. Use the exact fixture below. Clearly mark all dates, restrictions and model results as illustrative. Produce interactive 1440 × 900 and 390 × 844 views with coherent intermediate layouts, keyboard controls and a printable brief. The principal interactions must work offline. Use clean Czech typography, real street geometry, thin rules and large map and calendar surfaces. Spend the available space on the decision.

> Include the public transport decision in §7. Open the dated line X case from the city view, let the user block or protect the replacement bus and test available capacity by departure. Keep the historical case distinct from the June 2027 roadworks calendar.

OpenDesign's Prototype workflow accepts a natural-language brief for linked HTML screens. The specification also works as a handoff to a designer. Place the [local geometry](olomouc-centre.geojson) beside the prototype. The file can be served as a static asset or embedded during the build. [OpenDesign prototype workflow](https://open-design.ai/solutions/prototype/)

## 1. Starting screen and visual composition

Use an off-white municipal street atlas with working annotations in ink and blue. Keep the north-up cartography, street labels and works bars recognisable when projected in a meeting. The application opens directly to the decision.

| Area at 1440 × 900 | Specification |
|---|---|
| Top line, 52 px | Left-aligned plain wordmark **Koordinace uzavírek**, city **Olomouc** as context, project switcher **Plán prací · červen 2027**. Right-aligned **Podklady** and **Podklad k jednání**. Use a small text label **Ukázková data** in the project context. |
| Plan strip, 60 px | Show **Plán A · výchozí** and the action **Vytvořit variantu**. When B exists, show **Plán B · posun termínu** and **Porovnat A/B**. Use **7. 6. – 2. 7. 2027** as the fixed comparison horizon. The selected instant reads **st 16. 6. · 07:30**. |
| Main field, about 540 px | The map takes the remaining width beside a 380–420 px decision sheet. A hairline separates them. Initially frame Palackého and tř. Svobody, with the named junction near the centre. Place an unboxed street label beside each work and a compact legend/scale/attribution along the lower edge. |
| Decision sheet | Heading initially **Souběh dvou prací**. Lead with **14.–18. června · 5 dní**, then two project rows and **Upravit termín**. After recalculation switch to **Co se změní** with the horizon, three aligned numeric columns and a plain-language interpretation. |
| Bottom calendar, about 248 px | Full width. Sticky 216 px work-name column, calendar weeks, weekdays and individual dates. Two source rows and a variant lane when comparing. Use restrained weekend shading and an unmistakable shared-overlap bracket. Selecting another date moves the map cursor and preserves the comparison. |

Default map tab is **Práce**. A computed **Dopady** layer maps one selected metric, unit, mode and interval at a time. Evidence and sensor layers open on demand. Use a compact map/list switch labelled **Mapa / Seznam úseků**. The list is a first-class way to select features. Let the sheet collapse to free horizontal space. Avoid a landing-page hero, a sidebar of unrelated navigation, decorative KPI cards, gradients, fictitious logos and scrolling marquees.

## 2. Graphic system

| Token | Value and use |
|---|---|
| Paper / surface / rule | `#F6F4EE` atlas ground, `#FFFEFA` sheet, `#CCD1C9` passive separators. The page uses grid alignment and rules for hierarchy. |
| Text | `#223139` primary, `#465651` secondary. Muted `#597068` can carry readable metadata on paper. |
| Selection | Cobalt `#1949A7` for focus, selected outlines and primary actions. Use a 2 px keyboard focus ring with a light offset. Distinguish scenario A by solid stroke and B by outlined stroke with a small letter marker. |
| Roadworks / detour | Ochre `#955600` casing with diagonal work hatching. Magenta `#86265D` dashed line and direction arrows for an evidenced signed diversion. Overlap uses a bracket or crosshatch with dates. A coinciding date alone never draws a detour on the map. |
| Quantitative layers | Increased delay in warm dark ochre, decreased delay in cool `#205D56`, neutral near zero in gray. Each legend prints signed values, unit, bin and comparator. Lines vary in width or pattern as well as hue. Missing coverage has a dotted outline and **Bez dat** in the list. Keep closure hatching legible above this layer. |
| Typography | Source Sans 3 with Latin Extended for labels and reading, system sans fallback. IBM Plex Mono or tabular system digits for times and aligned numbers only. Title 24/29, sheet heading 20/25, action and body 15/21, compact labels 13/17, map labels 12–14 px. |
| Structure and motion | 4 px spacing unit, 16 px sheet insets, 24 px major group spacing. Small controls have 2–4 px corners. Full surfaces are flush. Animate selection or transitions for about 150 ms. Start playback paused and respect reduced motion. |

Use Czech conventions such as **1 240 voz·h**, **−130 voz·h**, **07:30**, **18. 6. 2027**. Explain **voz·h** as **vozohodiny** in the metric details. Place units in headings and axes. Use the true minus sign. Critical actions have text labels. The focus order is project, scenario, date, work selection, decision, calendar. Offer skip links to map/list, calendar and decision.

**Cartography.** The accompanying GeoJSON contains WGS84 street centreline and building geometry, four mapped places and fictional work/focus annotations. Use street class for casing and weight. Render modest building footprints under the streets. Label Palackého, tř. Svobody, 8. května and a few nearby streets. Prioritize the two works over background labels. Use a local metric projection or Web Mercator with latitude-correct scale. Keep embedded **© OpenStreetMap contributors** attribution visible, including on printed maps. Work overlays follow the supplied geometry. The fixture has no surveyed lane layout, transit stops, signal phases or measured trajectories. Show the local junction as an explicitly labelled schematic. [OpenStreetMap attribution](https://www.openstreetmap.org/copyright)

## 3. The linked interaction

| Step | User action | Required response |
|---|---|---|
| 1 · Locate | Click **5 dní souběhu** on the calendar or select **Souběh prací** from the list. | Select both jobs, highlight both mapped extents and show the shared dates, restrictions and responsible *roles*. Label the finding **Časový souběh**. Preserve the user’s zoom when inspecting a second finding. |
| 2 · Propose | Choose **Vytvořit variantu**, select the Svobody bar, then **Upravit termín**. | B copies A. An inspector offers a date picker with a **Posunout o 7 dní** shortcut and keyboard entry. Show old/new dates, **Délka 12 kalendářních dní**, and the later end date. **Použít ve variantě** commits one undoable edit. Cancel restores the prior state. Dragging has the same effect as the picker. |
| 3 · Recalculate | Confirm the date edit. | Calendar recomputes immediately. Source A persists, B shows **Bez souběhu**. Keep a thin outline for B's former bar while selected. Mark previous traffic results **Výsledky před změnou**. **Přepočítat dopady** loads the explicitly bundled fixture for the exact schedule. A simulated progress sequence may distinguish city results ready from local results pending. |
| 4 · Compare | Select **Porovnat A/B**. | Show one shared full horizon and A, B, **Rozdíl B − A**. Lead with the moved job and its new end date. Give the central estimate and the assumptions under which the ranking reverses. For unsupported dates show exact calendar facts and **Pro tuto variantu nejsou připravené modelové výsledky**. |
| 5 · Inspect | Choose **Detail křižovatky** from the map or movement list. | Open **náměstí Národních hrdinů · příjezd od západu**. Keep date, time and scenario context. Synchronized A and B diagrams use the same zoom, orientation, ruler and queued-vehicle convention. If only one diagram fits, switch A/B without resetting it. |
| 6 · Review | Select **Zpět na plán**, then **Podklad k jednání**. | Restore the previous viewport, selected work and clock. Show a single printable brief with the original and proposed dates, horizon, consequences, limitations, metric source and reviewer note. Enable browser print / Save as PDF. No permit status changes. |

**Asking the tool to propose dates.** Also support **Najít vhodné termíny** from the working calendar. Show both jobs in a compact form with **Pevný termín** for Palackého, the two allowed starts **14. 6. / 21. 6.** for tř. Svobody, the fixed 12-day duration and the **Dokončit do 2. 7.** constraint. **Porovnat přípustné termíny** opens the two evaluated calendars side by side, showing five versus zero shared days, the three demand cases and the later finish. Offer **Otevřít jako variantu B** to inspect the proposal without overwriting A. If S is fixed too, return the single admissible calendar and explain which lock excludes the second. Label the search result **Ukázkový výpočet · 2 posouzené termíny** when both were evaluated. Provide no universal winner when demand changes the order. This path and the manual edit must open the same B revision and junction detail.

Map and timeline have separate time scales. Selecting a work date changes active phases. Selecting a clock time chooses the corresponding model bin on that date. A vehicle playback control, if implemented, advances only the local illustrative trace. A quarter-hour maximum must never masquerade as an instantaneous frame. The city view remains navigable when no local result exists.

## 4. Exact fixture for the prototype

**All projects, owners' roles as assigned here, operating assumptions and numerical outputs in this section are fictional.** The mapped street geometry and locality names are real. Keep **Ukázková data** visible in the workspace and **Ukázkový model** on every result panel and export. Use fixture ID **OD-DEMO-1** in evidence drawers and on the brief. The historical replay described in the engineering specification is a separate dataset.

| Job | Map feature | A inclusive | B inclusive | Example restriction |
|---|---|---|---|---|
| P · Palackého | `work-P` | 7.–18. 6. 2027 | 7.–18. 6. 2027 | Partial roadworks on the west approach. Owner role **Správce komunikace**. |
| S · tř. Svobody | `work-S` | 14.–25. 6. 2027 | 21. 6.–2. 7. 2027 | Partial works on the northern section. Owner role **Správce sítě**. Review role **Provozovatel MHD**. |

Both jobs last 12 calendar days. A has a five-day overlap on 14–18 June inclusive. B has zero overlap. Both calendars finish their required work by 2 July. On **16 June**, P and S are active in A, only P in B. On **30 June**, neither is active in A and S is active in B. Include the later week in both totals and make 30 June selectable. The work overlays do not encode tram restrictions. Public transport impacts in this fixture are **Nevyhodnoceno**.

**Comparison table** under **Zdržení silničních vozidel za celé období**. All absolute values are extra vehicle-hours against the same background for the same work horizon. B minus A is calculated from matched assumptions.

| Assumed demand | A (voz·h) | B (voz·h) | B − A (voz·h) |
|---|---:|---:|---:|
| Nižší | 980 | 920 | −60 |
| Střední | 1 240 | 1 110 | −130 |
| Vyšší | 1 485 | 1 510 | +25 |

Write **Při střední poptávce vychází varianta B o 130 vozohodin lépe. Při vyšší poptávce se pořadí obrací.** The fixture supports **Výběr závisí na poptávce**. It contains no numerical probabilities or confidence intervals. Transit passenger-hours read **Bez údajů o obsazenosti**. The meeting brief may record a human preference and its rationale.

**Microscopic inspection fixture.** Inspect `focus-NH`, schematic west approach at náměstí Národních hrdinů, on 16 June. In schematic plan view the stop line is at **0 m** and a second clearly named mark at **90 m** is the assumed boundary to the upstream movement. The axis increases upstream. Show **Maximální délka fronty za 15 minut**. Use one shared 0–150 m scale. Illustrative bin maxima:

| Bin begins | A | B |
|---|---:|---:|
| 07:15 | 68 m | 52 m |
| 07:30 | 118 m | 64 m |
| 07:45 | 103 m | 75 m |
| 08:00 | 80 m | 68 m |

At 07:30–07:45 the maximum in A exceeds the assumed 90 m boundary by **28 m**. B has **26 m** of storage left at its maximum. Draw a solid scaled bar for each maximum with a perpendicular stop line and thin 90 m reference. Provide an aligned time profile underneath. The fixture establishes an exceedance sometime in the bin. There is no evidence for its duration, the second of maximum, the signal state or how many trams were delayed. Show **Doba blokování: bez dat** if requested. A street-level animation is optional. If present, label it **Schematické přehrání**, keep it paused by default, and never generate observed positions from the four bins. Outside the four bins show **Místní výsledek není k dispozici** with a jump to 07:30.

## 5. Components, exceptional states and responsive behaviour

| Component or state | Interaction and copy |
|---|---|
| Evidence drawer | Every modeled number opens its metric definition, units, horizon/bin, scenario, source, quality and run/fixture ID. Use **Evidence uzavírek**, **Pozorování**, **Model města**, **Místní model**, **Ukázkový model** where appropriate. A measured count is never relabelled as a measured queue. |
| Constraint finding | Show **Nesplněná podmínka** with affected service/movement, interval and source. Distinguish it from **Nelze ověřit** and from a simulated delay. A failed constraint removes the option from the eligible set, while its reason stays selectable. |
| Status and empty states | Keep **Počítá se**, **Výsledek před změnou**, **Výpočet se nezdařil**, **Bez dat**, **0** and **Zrušeno** distinct. Offer retry after failure and undo after an edit. Changing A/B while a run finishes must not attach the result to the wrong revision. |
| Date editing | Show duration, later finish, bound violations and overlap live. A locked job has a lock icon, text reason and no enabled drag handle. If edit validity fails, retain entered dates for correction. |
| Detailed map | Use a table alternative for amounts, directions, locations and intervals. Legends follow active units. Preserve keyboard focus when moving between a row, a map feature and a drawer. Meaningful states survive grayscale printing. |
| 1024–1199 px | Calendar stays full width. Narrow the decision sheet; permit a bottom sheet or dedicated comparison tab if map labels would otherwise collide. Show the same date and revision in each view. |
| 390 × 844 | Sticky **Plán / Mapa / Dopady** switch. The first tab shows the two jobs and overlap. Use list rows **Práce, Od, Do, Souběh** with accessible date editing. Give local inspection and the meeting brief their own full-screen panels. Returning restores selection and scroll. |
| Brief | Print on A4. Include plan names, dates, moved works, A/B horizon results and units, the demand-dependent ranking, unknown MHD impacts, the data label, run/fixture ID and note. Hide controls. Embed map attribution when showing a map. |

## 6. Acceptance walkthrough

1. On the first screen a reviewer can identify both works and the five shared dates without opening a menu. Selecting either work by list or map selects the same record.
2. With only a keyboard, create B, shift S seven days and read its later end date. The overlap disappears immediately. Traffic results remain stale or unavailable until requested. Undo and cancel give distinct, correct outcomes.
3. Recalculate the exact fixture. Confirm the three signed differences, include the full July tail and show the ranking reversal. Arbitrary schedules do not receive these results.
4. Open the west approach from both map and list. At 07:30 identify the 90 m assumed storage mark, A's 28 m exceedance, B's 26 m spare storage, and the model source. Change the clock outside the local extent and see the missing-data state.
5. At 390 px and 200% text zoom, controls and values remain accessible. No essential action requires dragging, hover or color alone. Provide visible focus, labelled controls, text alternatives, reduced motion and WCAG 2.2 AA contrast. Use at least 24 × 24 CSS px interactive targets or compliant spacing, with larger touch controls where practical. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
6. Print the brief. A colleague seeing only that page can tell which job moved, what the model assumes, what improves, what remains unknown and whose decision comes next.
7. Starting from A, ask the tool to propose dates. Reproduce the same B comparison as the manual change. Lock S and confirm that only the original date remains eligible. Reach every action on this path from the mobile plan tab.

The professional precedents are MELVIN's linked conflict list, map and responsible parties, Olomouc's own register of works and detours, and DPMO's local stop diagram. The stop **Náměstí Hrdinů** and junction **náměstí Národních hrdinů** have different labels. The study is desk research. A city planner and transit representative should test the first prototype against a coordination meeting they actually conduct. [MELVIN manual, §12.6](https://docs.ndw.nu/blob/Melvin%20gebruikershandleiding.pdf) · [Olomouc traffic notices](https://www.olomouc.eu/portal/dopravni-aktuality/) · [DPMO stop diagram](https://www.dpmo.cz/doc/schema-namesti-hrdinu-10.12.2023.pdf)

## 7. Public transport as a planning option

Add **Veřejná doprava** to the city map layers and **Dopad na MHD / MHD jako alternativa** to the decision sheet. Keep the selected plan, service date, direction and time visible. On the map, show stops with service, allowed bus movements, suspended tram sections and confirmed replacement paths using distinct line patterns. Selecting a stop lists the platform, direction, next departures, service source and date. The app's working November example lists calls per line and platform within 100 m of a selected work. Label the finding **V blízkosti uzavírky** and let the planner mark the route for review. A tram line crossing a highlighted road is insufficient evidence that a tram ceases to run.

**Dopad na MHD** shows which trips remain possible, which stops or transfers become inaccessible, and any measured or modeled passenger delay. **MHD jako alternativa** shows what a specific mitigation buys, which departure is full and what changes for existing transit users. Show the no-mitigation and mitigation plans side by side. Use dynamic text for missing loads. Allow a user to enter an explicitly hypothetical value or return to **Obsazenost neznámá**. A passenger who has no usable journey does not earn a road-traffic benefit.

The companion interactive example **mhd.html** is a second, dated case reachable through **Případ výluky tř. Svobody · 10. 6. 2026**. Restore the user's original calendar and date on return. Keep historical 2026 timetables out of the fictional June 2027 A/B comparison unless a future service plan has been supplied.

| Evidence shown | Expected interaction |
|---|---|
| Published June works closed the tram section Okresní soud–Tržnice. Replacement bus X served six stops from Náměstí Hrdinů to Hlavní nádraží. | Click the blocked section. Show the distinct road and rail permissions and the four scheduled departures in the 07:15–07:35 window, end exclusive. |
| Hypothetical second job blocks the bus too, with no approved diversion. | Four of four departures lose through passage. Grant a bus exception to restore the path. Passenger delay remains unknown. |
| Four illustrative 12 m buses, design load 60, each carrying 57 existing or displaced passengers at the critical section. Ten otherwise solo drivers can use each departure and half would switch. | Show a ceiling of 12 replaceable car trips. Upgrade only the 07:25 vehicle to an 18 m bus, design load 95. Show 14, a gain of two. Its remaining capacity cannot serve people who require the other three departure times. |
| Passenger data are missing. | Keep published service facts visible. Show an unknown capacity-limited result for an open path and zero possible through trips on X when the path is blocked. Label the historical service, city design standards and assumed loads independently on the export. |

Acceptance includes changing inputs by keyboard, inspecting a single departure on mobile, and a print view that states the dates, direction, service assumptions, comparator and unmeasured passenger outcomes. [Olomouc works bulletin](https://www.olomouc.eu/aktualni-informace/aktuality/30966) · [DPMO replacement timetable](https://www.dpmo.cz/doc/jr-bus-x-20260508.pdf) · [City service plan](https://kam.olomouc.eu/wp-content/uploads/2025/10/PDO_Olomouc_2026-2030_s-prilohami.pdf)
