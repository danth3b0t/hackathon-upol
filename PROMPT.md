# pen.dev design prompt — „Plánovač uzavírek · Olomouc“

> How to use: paste **Part 0 (shared context)** together with **one phase at a time** (Phase 1 → 2 → 3).
> After each phase, review the result and iterate on the same .pen file with targeted edits rather than regenerating everything.

---

## PART 0 — SHARED CONTEXT (paste with every phase)

You are a senior product designer. Design static, implementation-ready screens in this .pen file for a desktop-first, responsive web app: **„Plánovač uzavírek · Olomouc“**. These are design frames only; the developers will implement them later in React + MapLibre. Build a token set and reusable components first, then the screens, and use only those tokens and components in the screens.

### Product in one paragraph
A map-first tool for planning road closures in Olomouc and coordinating them between **applicants** (companies that need to close a road) and **reviewers** (the road owner: Město, Kraj or Stát). An applicant selects road segments, sets dates and the closure type, and the system runs its traffic model to show the new traffic load. The closure then becomes **Čeká na posouzení** (pending). The applicant sends the official documents to the reviewer **outside the app** (data box / e-mail). The reviewer sees the impact in the app and **may** approve or reject the closure there. That step is optional: the reviewer can also use the app purely as a visualisation tool. The **applicant is responsible** for recording the final decision once the official answer arrives, but the reviewer can shorten this by recording the decision directly. The app also works as a **planner**: anyone signed in can see which closures are planned for a chosen date range.

### Language and units
All UI copy is in Czech with correct diacritics. Use Czech date format „3. 5. 2027“, 24-hour time „7:00–18:00“, and the units voz/h, voz·h, min, s, km, km/h. Put a non-breaking space between a number and its unit. Use realistic Czech copy everywhere and no lorem ipsum.

### Roles (show the current role in a header chip, e.g. „Žadatel · Stavby Haná s.r.o. ▾“)
1. **Žadatel** (applicant). Applicant type is one of: Stavební firma · Správce sítí (voda, plyn, elektřina, teplo, telekomunikace) · Pořadatel akce · Městská organizace.
2. **Posuzovatel** (reviewer). The reviewer is determined by the owner category of the closed road:
   - **Město** → Statutární město Olomouc (local roads)
   - **Kraj** → Správa silnic Olomouckého kraje, SSOK (class II and III roads)
   - **Stát** → Ředitelství silnic a dálnic, ŘSD (motorways and class I roads)
   - A closure that spans segments of several owners goes to **each** of those reviewers, and each one decides separately.
3. **Nepřihlášený / jiný uživatel**: sees the map and closures, but applicant contact details are **locked** (design the locked state).

### Closure statuses (one status chip component, colour plus text, never colour alone)
- Rozpracováno (draft, visible only to the applicant)
- **Čeká na posouzení** (pending)
- Schváleno
- Zamítnuto
- Stažena (withdrawn by the applicant)
- Approved closures also show a derived time label: Plánovaná · Probíhá · Ukončená.
- **Provenance is mandatory on every final decision.** Show a small label naming who recorded it: „Zaznamenal posuzovatel · SSOK · 12. 4. 2027“ or „Zaznamenal žadatel · č. j. rozhodnutí …“. Trust is the core value, so the source of every status change must always be visible.

### Road owner categories (owner map mode)
| Category | Legend label | Colour | Line |
|---|---|---|---|
| Stát | Stát · ŘSD | #0072B2 | solid |
| Kraj | Kraj · SSOK | #00876A | solid |
| Město | Město Olomouc | #B86E00 | solid |
| Private access roads | Účelová komunikace · jiný vlastník | #737373 | thin solid |
| Missing data | Vlastník nezjištěn | #737373 | dashed |

For the last two rows the hover card says „Vlastníka ověřte u odboru dopravy Magistrátu města Olomouce“ with a contact link. **Never mix owner colours with traffic colours on the same lines.**

### Brand: City of Olomouc visual identity (source: vizual.olomouc.eu, brand „Statutární město Olomouc“)
- **Official colours:**
  - Červená #F41E1F
  - Šedá #A2A2A2
  - Tmavě šedá #737373
  - Černá #000000
  - Modrá #27318A
- **Typeface:** Akzidenz Grotesk CE (Light 300, Regular 400, Medium 500, Bold 700). Where it isn't available, use the official fallback: Arial, or Helvetica on Mac. Use tabular numerals for all figures.
- **Logo:** use a placeholder frame for the horizontal city logo („Logo na délku“, downloaded from vizual.olomouc.eu) in the panel header. Keep clear space around it and never recolour it.
- **Accessibility constraints on brand colours** (respect these exactly):
  - #F41E1F on white is about 4.2:1, which fails AA for 12–14 px text. Use it only for the logo, a 4 px brand bar at the top of the panel, the selected-tab indicator, and icons or text of 24 px or more.
  - For the primary button fill and red text, use a **derived** shade, red-700 #D0151A (about 5.5:1 with white). Label it in the token sheet as „odvozeno, není v manuálu“.
  - #A2A2A2 is about 2.5:1 on white, so use it only for decorative dividers and never for text or essential borders.
  - Use #737373 for secondary text only on pure white. On tinted surfaces use derived #5E5E5E.
  - Use Modrá #27318A for links and the **focus ring** (2 px ring plus a 2 px white offset).
- Brand red is reserved for UI chrome and the error/destructive state. **It never appears in map data.**

### Functional map palettes (not brand, colour-blind-safe; every line colour must reach at least 3:1 against the basemap, so verify each one)
- **Traffic slowdown** (sequential, light→dark, 5 steps): #8C7BC4 → #7360B4 → #5A45A0 → #432F86 → #2E1A66. Line width encodes volume (voz/h) in 4 width classes. Two-way roads are drawn as two offset parallel lines.
- **Impact change** (diverging):
  - less traffic: #1D5A9E strong / #3F86C6 mild
  - zero: #BDBDBD hairline
  - more traffic: #C2620A mild / #8A3B00 strong
- **Draft closure:** dashed #000000 line with a white casing.
- **Planned closures:** diagonal-hatched line plus a date chip.
- **Detours:** numbered arrow routes in dark grey #3C3C3B with white casing; the route number sits in a circle badge.
- **Basemap:** light, low-contrast vector style. Land #F4F4F2, water #DCE6EE, minor roads white, labels #5E5E5E, buildings flat #E6E6E3.

### Map illustration
Draw a schematic but plausible Olomouc street network as a static illustration, with the river Morava and the historic-centre ring. Use real street names in labels and cards: Třída Svobody, Masarykova třída, Palackého, tř. 17. listopadu, Velkomoravská, Pražská, Hodolanská, Polská, Holická, Kosmonautů, Jeremenkova, Tylova, Švermova. Owner assignments and traffic figures are **sample data**; say so in a dev-notes frame.

### Layout
- **Desktop 1440×1000:** a full-screen map with one compact floating panel, 380 px wide, on the right with a 16 px margin.
  - Top of the panel: brand bar, logo, role chip, then a segmented control „Plán | Uzavírky | Podklady“.
  - Map controls (zoom, 2D/3D, „Moje poloha“ is not needed) in a vertical group at bottom-left.
  - Map-mode switch „Doprava | Vlastník silnice | Plánované uzavírky“ floating top-left.
  - The legend floats bottom-left above the controls.
- **Phone 390×844:** a non-modal bottom sheet with 3 snap points (peek 120 px / half / full). Map controls move up with the sheet. The mode switch becomes a horizontally scrollable chip row at the top.
- **No dashboards or charts as primary content.** Results live on the map, with at most 3 KPIs.

### Design system
- 8-pt spacing; radius 8; shadows only on floating surfaces (panel, cards, sheet, popovers).
- Panel text sizes 14 and 12, plus one 24 size for KPI figures.
- One accent colour (brand red per the rules above) and neutral greys.
- **WCAG 2.2 AA:**
  - visible focus everywhere;
  - a full keyboard path: search → preview → select segment → fill form → compute → read result;
  - focus moves to the result heading when a computation finishes;
  - a live-region summary text for results;
  - touch targets of at least 44 px;
  - visible labels that match accessible names;
  - every map colour backed by text in a card, list or legend;
  - a reduced-motion variant (no animated progress, no fly-to).
- **Honesty rules:**
  - This is a model, not live traffic: no „live“ and no real-time badges.
  - No confidence %.
  - Never recommend a date.
  - Synthetic or uncalibrated data is always labelled right next to the number it affects, e.g. the model-status line „Model: nekalibrováno · v 07:00 pod měřením na 10 z 11 sčítačů“ with a „Podrobnosti“ link.
- **No AI features or AI wording anywhere.**
- 3D is **off by default**. A „3D budovy“ toggle in the map controls is enabled only at street zoom. Buildings are muted, translucent grey extrusions and must never hide closure or detour lines (lines are drawn above the buildings).

### Hover card (one component used everywhere; same content on hover, keyboard focus and tap)
- Street name
- Section „v úseku Tylova – Švermova“
- Direction „směr centrum“
- Hourly volume „640 voz/h“ and speed „31 km/h“ at the selected hour
- Owner category chip, road manager name, and „Kontakt“ link
- No IDs or coordinates, ever.

### Sample data (use consistently across all frames)
- **Closure A:** „Rekonstrukce vodovodu – Tylova“
  - Applicant: Stavby Haná s.r.o. (fictional), Stavební firma; contact person Jana Dvořáková
  - Reference no. „VZOR-2027/0142“
  - Dates 3. 5. – 28. 5. 2027, daily window 7:00–18:00, type částečná (1+1)
  - Owner: Město
- **Closure B:** „Výměna kabelového vedení – Velkomoravská“, Správce sítí. Segments span **Kraj + Město**, so it has two reviewers.
- **Impact KPIs:** +412 voz·h extra delay · 38 s average delay per diverted vehicle · 278 unfinished trips.

---

## PHASE 1 — tokens, components, and the demo path (desktop + phone)

Create these pages in order: **00 Tokens**, **01 Komponenty**, **02 Desktop – hlavní scénář**, **03 Telefon – hlavní scénář**, **99 Poznámky pro vývoj**. Name every frame with an ID and a Czech title, e.g. „D-03 Návrh uzavírky“.

**00 Tokens:**
- colour (brand, derived, neutral, status, the three map palettes, owner categories), each swatch with HEX, role and contrast ratio
- type scale
- spacing
- radii
- elevation
- focus ring

**01 Komponenty** (all states: default / hover / focus / disabled / error where relevant):
- floating panel shell with header and role chip
- segmented control
- map-mode switch
- map controls incl. „3D budovy“ toggle
- hour slider 0–23 („Pracovní den · 7:00“)
- **date-range scrubber** for the planner
- legend (traffic / owners with km counts / impact / planned closures)
- hover card (segment, planned closure, locked-contact variant)
- KPI tile (normal, warning-replaced, zero)
- segment row (grouped by street and direction, with remove action)
- status chip
- provenance label
- conflict banner
- status timeline
- progress stages „Příprava · Simulace · Zpracování“ with elapsed time and „Zrušit“
- form fields:
  - název práce
  - termín od–do
  - denní okno
  - typ (úplná / částečná / 1+1)
  - žadatel (read-only from profile)
- buttons (primary red-700, secondary, tertiary, destructive)
- toast
- empty state

**02 Desktop – hlavní scénář** (1440×1000):
- **D-01 Mapa · Doprava (výchozí):** modelled weekday traffic at 7:00; hour slider; legend; model-status line.
- **D-02 Karta úseku:** hover card open on a two-way segment of Tylova.
- **D-03 Vlastník silnice:** owner mode with legend „Stát · ŘSD 18,4 km · Kraj · SSOK 42,1 km · Město Olomouc 213,7 km · Účelová 9,2 km · Nezjištěno 3,5 km“ and a hover card showing manager and contact. Add a panel card „Koho kontaktovat“ that lists the owners touched by the current selection.
- **D-04 Plánované uzavírky (plánovač):**
  - a date-range scrubber over the map (default: next 3 months);
  - hatched planned closures with date chips;
  - status filter chips (Čeká na posouzení / Schváleno / vše);
  - the panel tab „Uzavírky“ lists closures within the range, grouped by week.
- **D-05 Návrh uzavírky (žadatel):**
  - a click selects the nearest segment, with no disambiguation popup;
  - „Uzavřít navazující úseky“ extends the selection along the street;
  - a list of selected segments grouped by street and direction;
  - the form;
  - an auto-derived block „Posuzovatel: Statutární město Olomouc“;
  - primary action „Spočítat dopad“.
- **D-06 Výpočet:** the progress stages and elapsed time „0:24“, „Zrušit“, and the map dimmed but readable.
- **D-07 Dopad uzavírky:**
  - the diverging change map and the 3 KPIs;
  - side-by-side lists „Kam se doprava přesune“ and „Kde ubude“, grouped by street;
  - the model-status line next to the KPIs;
  - primary action „Odeslat k posouzení“.
- **D-08 Odesláno · Čeká na posouzení:**
  - a confirmation card with the status chip and the reviewer(s);
  - an explicit note: „Dokumenty k žádosti zašlete posuzovateli obvyklou cestou (datová schránka). Aplikace slouží k vizualizaci a evidenci stavu.“
  - action „Zaznamenat rozhodnutí“ (disabled until relevant, with a tooltip explaining why).
- **D-09 Posuzovatel · K posouzení:** the reviewer role, with the „Uzavírky“ tab filtered to „K posouzení (3)“ and a list of pending closures for their owner category.
- **D-10 Posuzovatel · Detail uzavírky:**
  - extent and impact map;
  - an applicant card (company, applicant type, contact person, reference no.);
  - KPIs;
  - a status timeline;
  - the optional decision block „Rozhodnutí (nepovinné)“ with: Schválit / Zamítnout, a comment, an optional „č. j. rozhodnutí“, and the note „Oficiální rozhodnutí odešlete žadateli obvyklou cestou.“
  - a secondary action „Pouze prohlížím“ that closes without a decision.
- **D-11 Žadatel · Zaznamenat rozhodnutí:**
  - a dialog with: Schváleno / Zamítnuto, date of the decision, „č. j. rozhodnutí“ (required), an optional attachment;
  - the resulting provenance label „Zaznamenal žadatel“.
  - Also show the variant where the reviewer already recorded it: the field is read-only, with the label „Zaznamenal posuzovatel · …“.
- **D-12 Detail uzavírky · Schváleno:** the full status timeline „Rozpracováno → Čeká na posouzení → Schváleno“ with comments and provenance, plus the time label „Plánovaná“.

**03 Telefon – hlavní scénář** (390×844): phone equivalents of D-01, D-02, D-04, D-05, D-07 and D-10, each showing the appropriate snap point of the bottom sheet.

**99 Poznámky pro vývoj:**
- map layer order (basemap → buildings → traffic/owner lines → planned closures → draft closure → detours → labels → cards);
- the hover/focus/tap behaviour;
- the keyboard path;
- which numbers are sample data.

---

## PHASE 2 — secondary flows

Add a page **04 Desktop – další stavy** using the existing components, plus phone versions where marked (P).

- **D-13 Konflikty (P):**
  - planned closures as hatched lines with date chips;
  - a conflict banner when dates overlap within 300 m or share a detour street: „Termín se překrývá s uzavírkou Velkomoravská (10. 5. – 2. 6. 2027) · 180 m“, with the action „Zobrazit“;
  - the hover card of a planned closure shows the applicant (company, contact person, reference no., status), with the contact **locked** for non-signed-in users: „Kontakt vidí jen přihlášení uživatelé“.
- **D-14 Více posuzovatelů:**
  - Closure B spans Kraj + Město;
  - the detail shows one decision row per reviewer (SSOK: Schváleno · Město: Čeká na posouzení);
  - the overall status stays „Čeká na posouzení“ until all reviewers have decided. Explain this in a one-line helper text.
- **D-15 Návrhy objížděk (P):**
  - 1–3 routes per closure (osobní / nákladní / autobusy) drawn as numbered arrows;
  - draggable via-points (show the drag handle and the hover state);
  - each route row: „+2,4 km · +6 min · nejvíce zatížená ulice Polská +180 voz/h“.
- **D-16 Dopad s varováním:**
  - the KPI tile replaced by the warning „278 cest nezačalo – součet času nelze vykládat jako úsporu“;
  - also the zero-exposure notice for a closure in a 0:00–4:00 window: „V tomto okně model neukazuje žádný provoz na uzavřených úsecích.“
- **D-17 3D budovy:** the street-zoom tilted view of the Tylova closure with muted translucent buildings and the closure line drawn clearly on top. The toggle is in the „on“ state.

---

## PHASE 3 — comparison, police hand-over, system states

Add a page **05 Desktop – rozšíření a systémové stavy**.

- **D-18 Porovnání scénářů:**
  - slots „Práce A“, „Práce B“, „Současně“ on the same time window;
  - a compact table: Δ voz·h, lost trips, largest street increase, interaction = Současně − (A + B);
  - no winner badge; an explicit state „Rozdíl v rámci šumu modelu“.
- **D-19 Předání Policii ČR – DI:**
  - a review screen with: extent map thumbnail, dates, detour, impact, applicant, owner(s);
  - actions „Exportovat PDF“ and „Odeslat DI PČR“;
  - a status timeline „Návrh → Odesláno → Vyjádření → Schváleno / Zamítnuto“ with comments.
- **D-20 System states** (desktop + phone):
  - empty („Zatím žádné uzavírky v tomto období“);
  - loading skeletons;
  - „Výpočetní služba nedostupná“ (keep the draft and offer a retry);
  - basemap failed (the data lines still render on a plain background, with a notice);
  - generic error with a retry;
  - reduced-motion variants of D-06 and D-17.

---

## DO NOT
- No AI features or AI wording.
- No „live“, no real-time badges, no confidence %, no date recommendations.
- No red, and no brand red, in map data.
- No charts or dashboards as primary content.
- No IDs or coordinates in the UI.
- No colour-only meaning.
- No 3D by default.
- No lorem ipsum.
- No real company names for applicants (use the fictional sample data).
