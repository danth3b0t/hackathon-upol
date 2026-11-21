# pen.dev refactor prompt: „Plánovač uzavírek · Olomouc“ after the team review

> **How to use:** paste the whole file. Execute the steps **in order** (Step 0 → Step 11). Each step ends with acceptance checks. Do not start a step before the previous step's checks pass.
> You are **refactoring** the existing `design.pen`, not regenerating it. Keep every frame's code and Czech title unless a step says otherwise. The evidence for every decision is in `REVIEW-FINDINGS.md` (cited here as §n).

---

## PART 0: Context

You are a senior product designer. You are editing `/Users/duongnguyenhoang/projects/hackathon-upol/design.pen` with the pencil MCP `execute` tool. Read `read_skill("execute.md")` first.

Rules for working in the file:
- Use the existing tokens (variables) and reusable components. When something changes in a component, change it **once in the component**, not in each instance.
- Create new things as reusable components first, then instance them.
- Never set IDs. Name every new node.
- Never `Delete` a frame listed as "archive"; `Move` it.

The product is unchanged from PROMPT.md, with these corrections from the review:
- The app is a **visualisation and coordination aid**. It has **no authority** in the formal procedure, and the office must not get "a second system" (§12).
- The applicant marks a closure in the app and shares it. The official papers go outside the app.
- The reviewer may look at it and may record a decision with one click.

Sample data (keep it consistent everywhere):
- Closure A: „Rekonstrukce vodovodu – Tylova“, Stavby Haná s.r.o. (fictional), contact person Jana Dvořáková, VZOR-2027/0142.
  - Term: 3. 5. – 28. 5. 2027, **Po–Pá**, 7:00–18:00. Owner: Město.
  - **No closure type anywhere** (§15).
- Other closures:
  - Holická: 19. 4. – 7. 5. 2027, nepřetržitě, Schváleno.
  - Velkomoravská: 10. 5. – 2. 6. 2027, Čeká na posouzení.
  - Palackého: 14. 6. – 30. 6. 2027.
  - Jeremenkova: 1. 7. – 15. 8. 2027.
- Demo date on the main map: **Po 3. 5. 2027 · 7:00**. On that day the only other active closure is Holická.
- KPIs: **+412 voz·h** zdržení navíc · **278** nedokončených cest. The „38 s“ KPI is removed; see Step 3.

## PART 1: Goal and priority

Goal: make the main scenario and the detours demo-ready, with much less text. Add the per-day planning the team agreed on. Archive what the team called unnecessary.

Priority order. If time runs out, stop after a finished group, never in the middle of one:
1. **Group A: main scenario + detours + 3D (must).** D-01, D-01b (new), D-02, D-05a (new), D-05, D-06, D-07, D-07b (new), D-15, D-17.
2. **Group B: the rest of the main scenario.** D-04, D-08, D-09, D-10, D-11, D-11b, D-12.
3. **Group C: secondary states, global rules only.** D-13, D-13b, D-16, D-16b, D-20a–g.
4. **Group D: archive** to page „06 Budoucí rozšíření“: D-03, D-14, D-18, D-19.
5. **Group E: phone, mechanical propagation only** (§19: „mobil odignoruj“).

## PART 2: Where the review overrides PROMPT.md

The review wins in every row. Apply these overrides and do not reintroduce the PROMPT.md version.

| PROMPT.md said | Now | Evidence |
|---|---|---|
| Traffic slowdown ramp: purple, 5 steps. "No red in map data." | Green → red congestion ramp, **4 classes**. The brand reds stay banned from the map. | §1 |
| The legend shows width classes in voz/h, the two-way note and the model status. | Minimal legend: words only, no numbers. | §2 |
| Model status („Model: nekalibrováno · … 10 z 11 sčítačů“) next to every number. | Removed from all screens. It lives only in the „Podklady“ tab. The result heading says „modelový odhad“. | §5 |
| Hover card: owner chip, manager name, „Kontakt“ link. | Not interactive: street, section, directions with values, owner chip, a click hint. No links, no manager line. | §6 |
| Map modes: Doprava, Vlastník silnice, Plánované uzavírky. D-03 owner mode. | Modes: **Doprava, Plánované uzavírky**. D-03 is archived. | §11 |
| Role chip „Žadatel · Stavby Haná s.r.o. ▾“ in the header. | A small **profile icon button**. No role switching. | §12 |
| „Navrhnout uzavírku“, „Odeslat k posouzení“. | No CTA on D-01 (clicking the map starts the flow). The final actions are „Uložit rozpracované“ and „Uložit a sdílet s posuzovatelem“. | §12 |
| Form field „typ (úplná / částečná / 1+1)“. | Removed (deferred). | §15 |
| Hour slider labelled „Pracovní den · 7:00“. | A **date button with a calendar** plus the hour slider. Closures active on that day are drawn on the map. | §13 |
| One aggregate impact for the whole term. | **Per-day impact**: a week strip of the closure's days, plus the hour. | §14 |
| PROMPT D-07: 3 KPI tiles in columns, two side-by-side lists. | 2 KPI rows, a „Celkový provoz / Změna“ switch, the detours list, and one collapsed „Největší změny“ list. | §8 |
| A 4-step tutorial list on D-01. | Removed. A 3-step stepper appears only once a segment is selected. | §4 |
| Phone equivalents of D-01, D-02, D-04, D-05, D-07, D-10. | Mechanical updates only. No new phone states. | §19 |

These PROMPT.md rules **still apply**:
- no AI wording;
- no „live“ and no real-time badges;
- no confidence %;
- never recommend a date (§14: no worst-day finder);
- no IDs or coordinates in the UI;
- brand red #F41E1F and red-700 #D0151A never in map data;
- never colour-only meaning;
- 3D off by default;
- fictional applicants;
- Czech copy with correct diacritics and non-breaking spaces before units;
- WCAG 2.2 AA (focus ring, 44 px targets).

## PART 3: Global rules (apply on every screen you touch)

1. **Less text.**
   - No explanatory paragraphs in the UI. Text that explains how the UI works goes into dev notes `GZiYG`. For example: „Stejná karta se zobrazí po najetí myší…“, „Po dokončení se zobrazí výsledek a fokus se přesune…“, „Mapa zůstává čitelná…“, „Barva čáry = zpomalení, šířka = …“.
   - A helper line is allowed only when it carries information the user cannot see elsewhere. Keep it to one line, ≤ 60 characters.
2. **No model-status rows.** Remove every instance of `tBM3j` („Řádek stavu modelu“) and every text containing „nekalibrováno“ or „sčítačů“ from all screens. Keep the component in 01 Komponenty and rename it „Řádek stavu modelu · jen záložka Podklady“.
3. **Minimal legend.** Use one of the new legend variants from Step 2.3. No numbers, no width classes, no two-way note, no footnote sentence.
4. **The hover card is not interactive.** No links, buttons or "Podrobnosti" on any card variant. Contact details live only in panels.
5. **Profile icon instead of the role chip** in every panel header.
6. **Two map modes:** Doprava | Plánované uzavírky.
7. **No closure type.** Remove „úplná“, „částečná“, „1+1“ and „Typ“ from all copy.
8. **Never colour alone.**
   - Congestion: the class word appears in the legend and in the hover card.
   - Change: signed values with ▲ (more) or ▼ (less) in lists and the hover card.
   - Planned closures: hatching.
   - Draft closure: a dashed line.
   - Detours: numbered badges.
   - Days with other closures: a hatched marker plus a number.
9. **Copy hygiene.** Remove leaked component defaults:
   - „Zobrazí se posuzovateli i v plánovači.“ and „Vyplňte název práce.“ under unrelated fields;
   - „Převzato z profilu …“ under non-profile fields.

   An error text appears only in an explicit error state.
10. **Detour and closure lines are always above traffic and buildings.**

## PART 4: Steps

### Step 0: Read-only snapshot

- Run `Print(GetVariables())`.
- Export PNG (scale 1) of every frame in Group A and Group B to `./design-assets/before/`.
- List all instances of `tBM3j`, `PFtuu`, `ecVYZ`-type role chips (`R3Z1cg` refs) and `TkOVP`/`rOdhP` refs with their screen frames. You will use this list in Step 11.

**Done when:** the snapshot folder and the instance list exist.

### Step 1: Tokens (page 00 Tokens `lePK5`)

1. Redefine the traffic variables with `SetVariables` (merge, no `replace`):

   | Variable | New value | Class label | Contrast vs land #F4F4F2 / white |
   |---|---|---|---|
   | `traffic-1` | #2E9A4B | plynulý | 3.27 / 3.60 |
   | `traffic-2` | #B35F00 | zhuštěný | 4.19 / 4.61 |
   | `traffic-3` | #9C2F22 | pomalý | 6.71 / 7.39 |
   | `traffic-4` | #561010 | kolona | 12.91 / 14.22 |

2. Retire `traffic-5`:
   - repoint every stroke or fill that references `$traffic-5` to `$traffic-4` (there are 2 in the map components `qp57C` and `p9Yu8q`);
   - then set `traffic-5` to the same value as `traffic-4`, with the swatch note „zrušeno – nepoužívat“.
   - Do not call `SetVariables` with `replace:true`.
3. Re-class the map line strokes so the city map reads plausibly:
   - most arterials `traffic-1` or `traffic-2`;
   - a few approaches to the ring `traffic-3`;
   - at most 3 short sections `traffic-4`, for example tř. Svobody at Palackého and Polská.
   - Keep the line widths (they still encode volume) and the two-way double lines.
4. Update the colour section `a0I6S`:
   - Replace the "Doprava – zpomalení" swatches with the 4 swatches above, each with HEX, class label, role „kongesce · doba jízdy vůči volné silnici“ and both contrast ratios.
   - Add one note line: „Odvozeno pro revizi: zelená → červená se světlostí klesající k tmavé. Nejde o značkovou červenou; #F41E1F a #D0151A se v mapě nepoužívají.“
5. Mark the owner tokens (`owner-*`) with the note „jen čip vlastníka v kartě úseku“.
6. Leave every other token unchanged. That includes the impact palette (`impact-*`), which is diverging blue/orange and colour-blind safe.

**Done when:**
- `GetVariables()` shows the 4 new HEX values and `traffic-5 == traffic-4`.
- No node references `$traffic-5`.
- The D-01 export shows a green → dark-red network and no purple.

### Step 2: Components (01 Komponenty `N1PHeZ`)

#### 2.1 Panel header (`fmdzP` → `VTpEF`)

1. Set the role chip `ecVYZ` to `enabled:false`.
2. In the logo row `K6wvE`, after the title „Plánovač uzavírek“, insert a new reusable component **„Profil“**:
   - a 32 px circle, `$surface-tint` fill, 1 px `$border-strong` stroke, initials 12 px Medium `$text`;
   - a 44×44 hit area, focus ring `$focus`;
   - accessible name „Profil · Stavby Haná s.r.o. · žadatel“.
3. Give „Profil“ the variants `zadatel` („SH“), `posuzovatel-mesto` („MO“), `posuzovatel-ssok` („SS“) and `neprihlaseny`. The `neprihlaseny` variant is a tertiary button „Přihlásit se“ instead of a circle.
4. Keep the brand bar, the logo placeholder and the tabs „Plán | Uzavírky | Podklady“.

**Done when:** the header is one row shorter, and no instance shows „Žadatel ·“ or „Posuzovatel ·“ text.

#### 2.2 Map-mode switch (`TkOVP`, and phone `rOdhP`)

- In every variant whose `mode` is `doprava` or `planovane`, set the item „Režim Vlastník silnice“ to `enabled:false`. The switch then reads **Doprava | Plánované uzavírky**.
- Leave the `mode:vlastnik` variants untouched; they are used only by archived frames.
- Keep the black active chip (§3).

#### 2.3 Legend (`Jarr4` variants)

1. **`doprava`:**
   - Title „Provoz“ (14 Medium).
   - One bar of 4 equal swatches (`traffic-1…4`, 8 px high).
   - Below it, 4 labels under the swatches: „plynulý · zhuštěný · pomalý · kolona“ (12, `$text-2`).
   - Then conditional rows, shown only on screens where they appear on the map:
     - „Uzavírka“ (black dashed sample with a white casing);
     - „Plánovaná uzavírka“ (hatched sample);
     - „Objížďka“ (dark line with a „1“ badge).
   - Delete: the width classes, „Zpomalení oproti volnému provozu“, the two-way row and the model row.
2. **`dopad`:**
   - Title „Změna provozu“.
   - A diverging bar (`impact-less-strong`, `impact-less-mild`, `impact-zero`, `impact-more-mild`, `impact-more-strong`).
   - Three labels under it: „▼ ubude · beze změny · ▲ přibude“.
   - Conditional rows „Uzavírka“ and „Objížďka“.
   - Delete all numeric ranges and the model row.
3. **`planovane`:** keep the 3 rows (Plánovaná uzavírka, Termín uzavírky chip, Návrh uzavírky). Delete the sentence „Zobrazeny uzavírky ve zvoleném období. Rozpracované návrhy …“.
4. **`vlastnik`:** leave as is (archive only).
5. Max size: 240 px wide. The `doprava` variant with 2 conditional rows stays ≤ 150 px tall.

#### 2.4 Hover card (`oNJGm` = „Karta úseku“)

1. **Variant `usek` (`Z5zWQ`):**
   - **KEEP:**
     - street `owAxD` („Tylova“);
     - section `upCh0` („v úseku tř. Spojenců – tř. Svobody“);
     - both direction rows `iAQ9h` and `AxfEQ` with their colour samples;
     - the owner chip `fxtd0` („Město Olomouc“).
   - **CHANGE:** each value text becomes value + class word, e.g. „640 voz/h · 31 km/h · zhuštěný“ and „410 voz/h · 38 km/h · plynulý“. Set each sample stroke to the matching `$traffic-n`.
   - **ADD** a last line (12, `$text-2`): „Kliknutím přidáte úsek do výběru“.
   - **REMOVE:**
     - `JISmm` („Pracovní den · 7:00 (model)“);
     - the model row `IaCqk`;
     - the manager line `iZzcb`;
     - the contact link `yGCkf`.
2. **Variant `vlastnik-nezjisteny`:**
   - owner chip „Vlastník nezjištěn“ (dashed sample);
   - one plain-text line „Vlastníka ověřte u odboru dopravy Magistrátu města Olomouce.“;
   - no link.
3. **Variants `planovana-uzavirka` and `zamceny-kontakt`:** make them identical. They show:
   - the closure title;
   - the status chip and time chip;
   - the dates;
   - the company name, without the applicant type.

   **REMOVE** „Ev. č. žádosti“, „Kontaktní osoba“, „Kontakt na žadatele“, „Kontakt vidí jen přihlášení uživatelé“, „Přihlásit se“ and „Podáno žadatelem …“.
4. Add a **change-mode example**: a new variant `usek-zmena` copied from `usek`. Its value texts read „▲ +210 voz/h oproti stavu bez uzavírky“ and „▼ −45 voz/h oproti stavu bez uzavírky“, with `impact-*` samples.
5. Card width ≤ 280 px. Shadow as for floating surfaces. Nothing inside is focusable.

#### 2.5 Day and hour picker (`fyq2c` „Posuvník hodiny“, both state variants)

- Replace the header `bV6l4`:
  - left: a secondary-style button with a calendar icon and the text „Po 3. 5. 2027“ and a chevron;
  - right: the hour „7:00“ (14 Medium, tabular numerals).
- Delete „Pracovní den“ and „Modelová hodina“.
- Keep the track and the ticks 0:00 / 6:00 / 12:00 / 18:00 / 23:00.

#### 2.6 New component „Kalendář“ (popover)

- 296 px wide, floating shadow, radius 8.
- Header: „květen 2027“ with ‹ › buttons, each 44 px.
- Weekday row: „Po Út St Čt Pá So Ne“, then a 6×7 day grid of 40 px cells.
- Variants for the day cell: `bezny`, `vybrany`, `s-uzavirkami`, `mimo-mesic`, `nedostupny`.
  - `vybrany`: `$brand-black` fill, white text.
  - `s-uzavirkami`: under the number, a 16×3 px hatched bar plus a 10 px count, e.g. „1“.
  - `nedostupny`: `$text-2`, no hover.
- Footer: one 12 px line „Šrafováno: dny s jinými uzavírkami“.

#### 2.7 New component „Dny uzavírky“ (week strip)

- Fits the 520 px day/hour picker.
- Row 1: ‹ „3. – 9. 5. 2027“ ›.
- Row 2: 7 chips, each 64×44: „Po 3.“, „Út 4.“, „St 5.“, „Čt 6.“, „Pá 7.“, „So 8.“, „Ne 9.“.
- Chip variants: `vybrany` (black), `bezny`, `mimo-termin` (So/Ne here, `$text-2` and struck-through day label, not selectable), `s-uzavirkami` (hatched 16×3 marker plus „+1“, accessible name „1 další uzavírka v tento den“).
- Insert it into a new variant of `fyq2c`, `obsah:dny-uzavirky`: the strip above the hour track. Remove the date button in that variant; the strip replaces it. The existing variants get `obsah:kalendar`.

#### 2.8 New component „Kroky návrhu“ (stepper)

- 3 steps in one row, labels „Úseky · Termín · Dopad“.
- States per step: `hotovo` (check icon + text, clickable), `aktualni` (black number circle, Medium text), `budouci` (outlined circle, `$text-2`).
- 32 px high, full panel width.

#### 2.9 KPI (`t3mqWl`, all 3 variants)

- Change the layout from tile to **row**: label left (14, `$text`), value right (24 KPI size, tabular numerals, unit 14).
- Full width, no border, 1 px `$divider` under each row.
- `varovani`: the row holds a warning icon and the text instead of a value.
- `nula`: the value is „0“.

#### 2.10 Other components

- **Map controls `r3lXm`:** hide the helper text „Dostupné při přiblížení na úroveň ulic“ in every variant (`enabled:false`). It becomes the tooltip of the disabled toggle (dev note). Keep 2D/3D and „3D budovy“.
- **Typ uzavírky `PFtuu`:** rename it to „Typ uzavírky · odloženo“ and move it to the archive page in Step 9.
- **Toast `ouOro`, success variant:** remove the action „Zkusit znovu“. The retry action stays only in `DUgyr` (chyba).
- **Buttons:** no change.

**Done when** (Step 2 overall):
- A screenshot of 01 Komponenty shows the new header, the 2-option switch, the 3 legends, the 5 card variants, the picker in both `obsah` variants, the calendar, the week strip, the stepper and the KPI rows.
- A `Get` visitor finds no text containing „nekalibrováno“, „Kontakt“ or „Přihlásit“ inside `oNJGm`.

### Step 3: Group A screens (page 02 `uERKf`)

#### D-01 Mapa · Doprava (`gy4fD`)

- **CHANGE:**
  - The map `nzmDD` shows the traffic layer in the new ramp.
  - Turn on the planned-closures layer `nzmDD/J2Qf2`, showing **only Holická**, hatched, with its date chip „19. 4. – 7. 5.“. Hide the other date chips.
  - The legend `f7C03B` becomes `doprava`, with the „Plánovaná uzavírka“ row only.
  - The slider `R7R4f` uses `obsah:kalendar`: „Po 3. 5. 2027“ · „7:00“.
- **Panel `q8Sas`:**
  - header with the profile „SH“;
  - tab „Plán“;
  - the search field (label „Najít ulici“, placeholder „Např. Tylova“);
  - one line „Klikněte na úsek v mapě nebo vyhledejte ulici.“
  - Nothing else.
- **REMOVE:**
  - „Šipkami projdete výsledky …“;
  - „Vyplňte název práce.“;
  - „Nová uzavírka začíná výběrem úseku“ and its paragraph;
  - the 4-step list;
  - the box „Zobrazeno: modelovaný provoz …“;
  - the model row;
  - the CTA „Navrhnout uzavírku“;
  - the helper under „3D budovy“.
- **KEEP:** the floating panel 380 px, the mode switch top-left (Doprava active), the map controls bottom-left.

**Accept:**
- The panel content (below the tabs) is ≤ 4 text nodes.
- The legend is ≤ 150 px tall.
- No number appears in the legend.
- The date button reads „Po 3. 5. 2027“.

#### D-01b Výběr dne a hodiny (NEW)

- Copy D-01 and place the copy right after D-01 in row `R9BqkB`. Name it „D-01b Výběr dne a hodiny“.
- Open the „Kalendář“ popover above the date button:
  - květen 2027, with 3 selected;
  - 1.–7. marked `s-uzavirkami` „1“ (Holická);
  - 10.–31. marked „1“ (Velkomoravská);
  - 14. 6. is not shown.
- Focus ring on day 3.

**Accept:**
- Popover and picker do not overlap the panel.
- Every marked day carries a hatch and a number, not colour alone.

#### D-02 Karta úseku (`gjakD`)

- **CHANGE:**
  - Same map and panel as the new D-01.
  - The hover card `AB8Dq` is the `usek` variant over the Tylova section, with the section highlighted (`road-focus` style: 10 px #204a64 at 45 %, as in the prototype).
  - The panel `TVIkP` is identical to D-01's panel. Delete the search results, „Tylova … Enter“, the box „Náhled: Tylova, oba směry …“, „Zobrazeno …“ and „Vybrat úsek Tylova“.
  - The legend `Pa5fz` becomes `doprava`.
  - The slider `S89MCq` uses `obsah:kalendar`.

**Accept:**
- The card has no interactive child.
- The card shows street, section, 2 directions with class words, the owner chip and the hint line, and nothing else.

#### D-05a Výběr úseků (NEW, step 1)

- Copy D-05 (`nH8SX`) and place the copy right before D-05. Name it „D-05a Výběr úseků“.
- Map: the Tylova section selected (black dashed draft with a white casing).
- **Panel:**
  - „Kroky návrhu“ with step 1 `aktualni`;
  - heading „Vybrané úseky · 120 m“;
  - the existing segment group and rows (`J1oPJ2`, `D0TdJ`) for both directions, each with its remove action;
  - „Uzavřít navazující úseky“ (tertiary);
  - the line „Posuzovatel: Statutární město Olomouc“;
  - primary button „Pokračovat k termínu“.
- Map hint `exf7w`: „Kliknutím přidáte nebo odeberete úsek“.
- The legend uses `doprava` with the „Uzavírka“ row (the draft).

**Accept:**
- No form fields are visible.
- The primary button is the only red element in the panel content.

#### D-05 Návrh uzavírky (`nH8SX`, becomes step 2)

- **Panel `okM9C`:**
  - stepper: step 1 `hotovo` (one summary row „Tylova · oba směry · 120 m“ with the tertiary „Upravit“), step 2 `aktualni`;
  - field „Název práce“ = „Rekonstrukce vodovodu – Tylova“;
  - „Termín od–do“ = „3. 5. – 28. 5. 2027“;
  - NEW field „Dny“: 7 toggle chips „Po Út St Čt Pá So Ne“ with Po–Pá on;
  - „Denní okno“ = „7:00–18:00“;
  - the line „Posuzovatel: Statutární město Olomouc“;
  - primary „Spočítat dopad“.
- **REMOVE:**
  - the segment list (now collapsed into step 1);
  - `PFtuu` „Typ uzavírky“ and the 1+1 helper;
  - the block „Žadatel (z profilu)“;
  - „Odvozeno automaticky …“;
  - all helper and error texts under the fields.
- The legend becomes `doprava` with the „Uzavírka“ row. The slider stays „Po 3. 5. 2027 · 7:00“.

**Accept:**
- 4 fields, 1 derived line, 1 button.
- No „typ“ text.
- No helper text.

#### D-06 Výpočet (`mpbMO`)

- **KEEP:** the progress stages „Příprava · Simulace · Zpracování“, the elapsed time, „Zrušit“, and the dimmed map.
- **CHANGE:**
  - The stepper shows step 3 `aktualni`.
  - The summary rows are Název, Termín („3. 5. – 28. 5. 2027 · Po–Pá · 7:00–18:00“), Úseky and Posuzovatel. Delete „Typ“.
  - The map status chip `FjTPt` reads „Počítá se dopad…“.
- **REMOVE:** „Mapa zůstává čitelná, úpravy jsou uzamčeny.“ and the paragraph „Po dokončení se zobrazí výsledek …“. Move that paragraph to dev notes.

**Accept:** no paragraph longer than one line is visible in the panel.

#### D-07 Dopad uzavírky (`b84tkh`), mode „Změna“

- **Map `SnNkJ`:**
  - the change layer;
  - the Tylova closure dashed;
  - the detour layer `SnNkJ/u6ENNb` **enabled**, with routes 1–3 drawn as dark #3C3C3B lines with a white casing and numbered badges, above every other line. This fixes §9.
- Legend `xj2D6` = `dopad` with the „Uzavírka“ and „Objížďka“ rows.
- Bottom centre: the picker `fyq2c` with `obsah:dny-uzavirky`:
  - week 3. – 9. 5. 2027, Po 3. selected;
  - Po–Pá `s-uzavirkami` „+1“ (Holická);
  - So/Ne `mimo-termin`;
  - hour 7:00.
- **Panel `I10atZ`, top to bottom:**
  1. Stepper: step 3 `aktualni`.
  2. Heading „Dopad uzavírky · modelový odhad“.
  3. One line „Po 3. 5. 2027 · 7:00–18:00“.
  4. A segmented control **„Celkový provoz | Změna“** with „Změna“ selected. Use segmented switch `G9OA5W`.
  5. KPI rows: „Zdržení navíc · +412 voz·h“ and „Nedokončené cesty · 278“.
  6. Section „Objížďky“ with 3 rows: badge + „Osobní vozidla · přes Švermovu“, „Nákladní vozidla · přes Palackého“, „Autobusy MHD · přes Havlíčkovu“. Below them, the tertiary button „Upravit objížďky“ (→ D-15).
  7. A collapsed disclosure „Největší změny (9)“ with a closed chevron.
  8. Actions at the bottom: primary „Uložit a sdílet s posuzovatelem“, secondary „Uložit rozpracované“, tertiary „Upravit návrh“.
- **REMOVE:**
  - the KPI tiles in columns;
  - the „38 s“ KPI;
  - both model rows;
  - the box „Návrh uzavírky / Dopad uzavírky / Rekonstrukce …“;
  - the open lists „Kam se doprava přesune / Kde ubude“ (their content now sits in the collapsed disclosure, as „▲ Švermova +210 voz/h“ … „▼ Tylova −640 voz/h · uzavřeno“);
  - the old CTAs.

**Accept:**
- Detour lines and badges 1–3 are visible on the map.
- The legend has no numbers.
- The panel shows ≤ 2 KPI rows and fits 1000 px without scrolling.
- The week strip shows 5 selectable days and 2 disabled days, and the markers use hatch + number.

#### D-07b Dopad · celkový provoz (NEW)

- Copy D-07 and place the copy right after D-07 in row `KForq`.
- **Map:**
  - the traffic layer in the congestion ramp, with the closure applied: Švermova and Polská `traffic-3`, one short section of tř. Svobody `traffic-4`, Tylova closed;
  - Velkomoravská hatched (active from 10. 5.);
  - detours visible.
- Legend: `doprava` with the „Uzavírka“, „Plánovaná uzavírka“ and „Objížďka“ rows.
- Week strip: „10. – 16. 5. 2027“, Po 10. selected. Po–Pá `s-uzavirkami` „+1“ (Velkomoravská; Holická ended 7. 5.).
- Panel: identical to D-07 except „Celkový provoz“ is selected, the date line is „Po 10. 5. 2027 · 7:00–18:00“ and the KPI values are „+455 voz·h“ and „291“ (sample: higher because of Velkomoravská).
- Show one hover card `usek` on Švermova: „Švermova · v úseku Tylova – Havlíčkova“, direction rows „1 020 voz/h · 14 km/h · pomalý“ and „760 voz/h · 22 km/h · zhuštěný“, owner „Město Olomouc“.

**Accept:**
- Switching between D-07 and D-07b changes only the mode, the day, the map colours and the KPI values.
- Every non-closed line uses `traffic-1…4`.

#### D-15 Návrhy objížděk (`O3sz9b`)

Move it from row `hg794` to a new row „Řada · Objížďky a 3D (D-15, D-17)“, appended to page `uERKf` with the same 120 gap.

- **KEEP:**
  - the 3 routes with badges;
  - the draggable via-point with the tooltip „Přetáhněte pro změnu trasy“;
  - the selected route card;
  - „Uložit objížďky“ and „Obnovit návrh“;
  - the back link „← Dopad uzavírky“.
- **CHANGE:**
  - The intro becomes one line: „Trasu upravíte přetažením bodu na mapě.“
  - Each route row has a title („Trasa 1 · Osobní vozidla“) and one line „+0,8 km · +3 min“. Delete „via …“ and „nejvíce zatížená ulice …“; the map shows them.
  - The legend `wO9sR` becomes `dopad` with the „Uzavírka“ and „Objížďka“ rows.
  - The header gets the profile icon.
- **REMOVE:** both model rows and „Trasy navrhl model podle skupin vozidel.“

**Accept:**
- The panel has ≤ 10 text nodes, excluding the header.
- Routes are drawn above the change lines.

#### D-17 3D budovy (`VFffd`)

Move it into the same new row as D-15.

- **CHANGE:**
  - Show the D-07b result (Celkový provoz, congestion ramp) at street zoom in a **real tilted view** (about 55°, as in the prototype `PitchToggle`).
  - Draw at least 25 muted translucent extrusions around Tylova and Švermova: #E6E3DE → #C4BFB7 at about 80 % opacity.
  - Draw the closure, detours and traffic lines above the buildings.
  - Toggle „3D budovy“ on, „3D“ selected.
  - The legend is `doprava` with the „Uzavírka“ and „Objížďka“ rows.
  - The panel is the D-07b panel.
- **REMOVE:**
  - the chip „3D budovy · jen na úrovni ulic · budovy jsou průsvitné …“;
  - the panel note „3D zobrazení je jen orientační …“;
  - the „Plánované uzavírky“ legend.

**Accept:**
- No building covers any part of a closure, detour or traffic line.
- The page reads as a striking hero view (the reviewers: „sexy“).
- 3D remains off on every other screen.

### Step 4: Group B screens

#### D-04 Plánované uzavírky (`nX5IM`): the "ghost view" of all closures

- **KEEP:**
  - the period control `UIsIt` („Uzavírky v období 12. 4. – 12. 7. 2027“, „Další 3 měsíce“, month chips);
  - the hatched closures with date chips;
  - the filter „Vše · 5 / Čeká na posouzení · 2 / Schváleno · 3“;
  - the week grouping.
- **CHANGE:**
  - The switch has 2 options, with „Plánované uzavírky“ active.
  - Each list row shows the title, „dates · window“, the company name **without** „· Stavební firma“, and the status and time chips.
  - Add the tertiary button „Provoz v konkrétní den“ next to the period control. Its dev note: it opens „Kalendář“ limited to the period, and choosing a day switches to Doprava with that date.
  - The legend `Ait0v` uses the `planovane` variant.
- **REMOVE:** „5 uzavírek · seskupeno podle týdne začátku“ (the count is in the filter) and the legend sentence.

**Accept:**
- No traffic colours appear on D-04.
- The „Provoz v konkrétní den“ button exists.
- The list text per row is ≤ 3 lines.

#### D-08 Sdíleno s posuzovatelem (`LjHW8`)

Rename the frame „D-08 Sdíleno · Čeká na posouzení“.

- **Panel:**
  - heading „Sdíleno s posuzovatelem“;
  - status chip „Čeká na posouzení“;
  - title;
  - „3. 5. – 28. 5. 2027 · Po–Pá · 7:00–18:00“;
  - „Číslo žádosti VZOR-2027/0142“;
  - one line „Posuzovatel: Statutární město Olomouc“;
  - one note „Podklady zašlete posuzovateli datovou schránkou.“;
  - buttons „Zaznamenat rozhodnutí“ (disabled, keep tooltip `MFLth`) and „Stáhnout žádost“ (keep, §10).
- **REMOVE:**
  - the reviewer card's 2nd line;
  - its „Kontakt“ link and duplicate „Čeká“ chip;
  - the long note;
  - the whole „Co dál“ block;
  - „· odesláno 3. 4. 2027“.
- **Toast `B4I8lH`:** „Uzavírka je sdílena s posuzovatelem“, without „Zkusit znovu“.

**Accept:** the panel content is ≤ 8 text nodes.

#### D-09 Posuzovatel · K posouzení (`AyYzD`)

- Profile „MO“.
- List rows: delete „· částečná (1+1)“ and „· částečná“. Shorten the helper to one line: „Rozhodnutí v aplikaci je nepovinné.“
- Floating card `HV1El`: apply the non-interactive rule. Delete „Kontakt na žadatele“, „Ev. č.“ and „Kontaktní osoba“. Contact details are in D-10's panel.

#### D-10 Posuzovatel · Detail uzavírky (`HHw9G`)

- **Map:**
  - picker `obsah:dny-uzavirky` as in D-07;
  - legend `dopad`;
  - detours visible.
- **Panel:**
  - Keep the applicant block (company, contact person, e-mail, phone). These are panel text, not links in a card.
  - KPI rows (2) for the selected day.
  - The status timeline.
  - A **decision block**: heading „Zaznamenat rozhodnutí (nepovinné)“, two secondary buttons side by side „Schváleno“ | „Zamítnuto“, and one optional field „Č. j. rozhodnutí“.
- **REMOVE:**
  - the radio pair;
  - the comment field;
  - „Oficiální rozhodnutí odešlete …“;
  - „Pouze prohlížím“;
  - the model rows;
  - the leaked helper/error texts;
  - „· částečná (1+1)“.

**Accept:**
- The decision takes one click.
- The week strip is present.

#### D-11 Zaznamenat rozhodnutí (`PxecH`) and D-11b (`lXBMe`)

- **KEEP:** the dialogs (the reviewers liked them, §16).
- **CHANGE:**
  - The panel behind each dialog becomes the new D-08 panel (with the status „Schváleno“ for D-11b).
  - In D-11, delete „Zobrazí se posuzovateli i v plánovači.“ and „Vyplňte název práce.“ under „Datum“ and „Č. j.“.
  - In D-11b, delete every „Převzato z profilu · kontaktní osoba …“ line.

#### D-12 Detail uzavírky · Schváleno (`pZvWb`)

- Delete the „Typ“ row.
- Fix the timeline:
  - provenance appears only on the „Schváleno“ step: „Zaznamenal posuzovatel · Město Olomouc · 12. 4. 2027“;
  - delete the provenance lines on „Rozpracováno“ and „Čeká na posouzení“;
  - no „SSOK“ anywhere (the closure is Město).
- Keep „Zobrazit dopad“ and „Stáhnout žádost (uzavírka se nebude konat)“.

**Accept (all Group B):** no „typ“, no model row, no role chip, and no leaked helper text.

### Step 5: Group C (global rules only, no redesign)

- **D-13 `jASLX` / D-13b `jQ79R`:**
  - Card variants per Step 2.4.
  - D-13's panel form is aligned with the new D-05 fields (no helper texts). Keep the conflict banner „Možný souběh uzavírek“ and „Zobrazit“.
  - D-13b keeps the panel line „Kontakty na žadatele vidí jen přihlášení uživatelé.“ and its „Přihlásit se“ button. The profile variant is `neprihlaseny`.
- **D-16 `HZnWW`:**
  - The warning KPI row „278 cest nezačalo – součet času nelze vykládat jako úsporu“ replaces the voz·h row.
  - Delete the 38 s KPI, the model rows and the last explanatory paragraph.
  - Buttons as in D-07.
- **D-16b `N7d6QY`:** keep „V tomto okně model neukazuje žádný provoz na uzavřených úsecích.“ Delete the model row and the long paragraph. Buttons as in D-07.
- **D-20a–g:** header profile, 2-option switch, model rows removed, legends per Step 2.3.

### Step 6: The stepper and labels in Group A must agree

Run a text visitor over Group A + B. These strings must not exist:
- „Odeslat k posouzení“
- „Navrhnout uzavírku“
- „Odesláno k posouzení“

### Step 7: Page 06 Budoucí rozšíření (archive)

1. Find empty space below page `q0G913`. Create the page frame „06 Budoucí rozšíření“: vertical, gap 48, the same page-header style as `EUqHv`.
2. Under the page header, add one text block (14, ≤ 8 bullets), titled „Odloženo po revizi týmu (21. 11. 2026)“:
   - vlastník silnice jako režim mapy;
   - typ uzavírky;
   - doporučení typu uzavírky;
   - porovnání více uzavírek;
   - předání Policii ČR;
   - pozvánky organizací;
   - společný případ se zprávami;
   - rozdělení uzavírky podle vlastníků.
3. Add the row „Řada · archiv“ and `Move` into it, in this order: D-03 `KB8yY`, D-14 `P0tRBn`, D-18 `K2LXxb`, D-19 `Ev9zS`. Also move the component `PFtuu` into a small frame „Archivní komponenty“ on this page.
4. Do not edit the archived frames.

**Accept:** pages 02, 04 and 05 no longer contain these 4 frames; page 06 does.

### Step 8: Phone (Group E, mechanical only)

Frames:
- P-01 `BwPWx`
- P-02 `GPWAe`
- P-04 `uQpRJ`
- P-05 `bgkmo`
- P-07 `qgFqZ`
- P-10 `naPmD`
- P-13 `zu3ot`
- P-15 `LUBeb`
- P-20a `yfvuK`
- P-20c `fLQ7s`

Changes:
1. Tokens flow automatically. Check that no purple remains.
2. The phone mode chip row `rOdhP` shows 2 chips.
3. Replace role chips with „Profil“.
4. Remove `tBM3j` instances and „nekalibrováno“ text.
5. Hover cards per Step 2.4.
6. P-05: delete `PFtuu` and the helper texts, and add the „Dny“ chips row.
7. P-07: buttons „Uložit a sdílet s posuzovatelem“ / „Uložit rozpracované“.
8. P-01: the date button „Po 3. 5. 2027“ in the hour-slider header.

Do **not** add a phone calendar, week strip or D-07b equivalent. Defer them.

**Accept:** a visitor over page `UTB0f` and row `NfARH` finds none of the banned strings listed in Step 10.

### Step 9: Dev notes (`GZiYG`)

Add or replace these notes, short bullets, Czech:

- **Pořadí vrstev:** podklad → budovy → doprava / změna → plánované uzavírky → návrh uzavírky → objížďky → popisky → karty.
- **Karta úseku:**
  - Zobrazí se na hover, fokus a klepnutí.
  - Je neinteraktivní; kontakty jsou jen v panelu.
  - Klik na úsek přidá nebo odebere celý úsek (oba směry, pokud existují), stejně jako prototyp `toggle(section)`.
- **Třídy kongesce** podle poměru doby jízdy k volnému provozu (prototyp `TrafficMap.tsx`): plynulý < 1,15× · zhuštěný 1,15–1,45× · pomalý 1,45–1,9× · kolona ≥ 1,9×. Prototyp přejde z `interpolate` na `step` se stejnými barvami jako tokeny. Šířka čáry dál kóduje voz/h.
- **Změna:** třídy ±30 / ±350 voz/h podle prototypu. V UI se nečíslují.
- **Den a hodina:**
  - Model počítá typický pracovní den po hodinách.
  - Datum určuje, které ostatní uzavírky jsou aktivní (a tedy výsledek dne).
  - Víkend zatím počítán jako pracovní den – viz Otevřené otázky.
- **Výsledek po dnech:**
  - Každý den v termínu s jinou sadou aktivních uzavírek je samostatný běh.
  - Dny se stejnou sadou sdílejí výsledek.
- **Stav modelu** (kalibrace, sčítače) se zobrazuje jen v záložce Podklady.
- **Objížďky:** prototyp `dan/simulation` zatím trasy nekreslí (jen počet „cesty bez objížďky“). D-15 je návrh dopředu.
- **3D:**
  - Výchozí 2D. Prototyp `PitchToggle` sám naklopí při zoomu 16,5 – sjednotit (vypnout automatické naklopení).
  - Budovy od zoomu 14 pod linkami.
- **Prototyp porušuje pravidla:** text „ID v síti“ a souřadnice v popisu úseku (`segments.ts` `location()`). Odstranit.
- Přesunout sem texty odstraněné z D-02 a D-06 (chování karty a fokus po výpočtu).

### Step 10: Reconciliation (run last; fix and re-run until clean)

1. **Banned-string scan.** Run a `Get` visitor over pages 02, 03 and 04, plus pages 05 and 06 excluding the archived frames. Print every text node containing:
   - „nekalibrováno“, „sčítač“, „Podrobnosti“;
   - „Odeslat k posouzení“, „Navrhnout uzavírku“, „Odesláno k posouzení“;
   - „částečná“, „Částečná“, „1+1“, „Úplná“, „Typ uzavírky“;
   - „Žadatel ·“, „Posuzovatel ·“;
   - „live“, „AI“, „%“;
   - „Pracovní den ·“, „Modelová hodina“;
   - „Vyplňte název práce.“ outside an error-state variant;
   - „Převzato z profilu“ outside the profile field.

   The expected result is **zero rows**.
2. **Variable scan.** No node references `$traffic-5`. No map-layer node uses `$brand-red`, `$red-700`, #F41E1F or #D0151A.
3. **Card scan.** No descendant of any `oNJGm` instance is a button, link or frame named „Kontakt“.
4. **Switch scan.** In every active-screen instance of `TkOVP` or `rOdhP`, „Vlastník silnice“ is hidden.
5. **Layout scan.** For every frame in Groups A–C, print each node where `ctx.problems` is set. Fix them all.
6. **Visual check.** Take a `TakeScreenshot` of D-01, D-01b, D-02, D-05a, D-05, D-07, D-07b, D-15 and D-17, then compare against the acceptance criteria above. Export „after“ PNGs to `./design-assets/after/`.
7. **Contrast check.** Confirm that the traffic swatches on the token sheet show the ratios from Step 1, and that panel text on `$surface-tint` uses `$text-2` (#5E5E5E), not #737373.
8. **Change log.** Append to dev notes a frame „Změny po revizi“ that lists every frame touched, created, moved or archived, one line each.

## PART 5: Open questions (each has a default; apply the default and list it in the change log)

1. **Final action labels.** Default: „Uložit a sdílet s posuzovatelem“ (primary) and „Uložit rozpracované“ (secondary). Alternative heard: „Odeslat“ / „Uložit předběžně“.
2. **Is the reviewer flow needed for the demo** („či tie view reálne potrebujeme riešiť na toto demo“)? Default: keep D-09 to D-12, simplified, at Group B priority.
3. **Weekends in per-day impact.** The prototype only has a weekday model. Default: closure days default to Po–Pá, so weekend days are `mimo-termin`. If a closure includes So/Ne, those days show the chip text „model pracovního dne“ in the dev note only.
4. **The „38 s / objíždějící vozidlo“ KPI.** The prototype does not compute it. Default: removed. Re-add it as a third KPI row only if the simulation outputs it.
5. **D-07 shows „278 nedokončených cest“ next to +412 voz·h.** In the prototype logic, unstarted trips replace the voz·h figure with the D-16 warning. Default: keep the PROMPT sample numbers, and label the row „Nedokončené cesty“, not „v modelu nezačaly“. D-16 stays the warning case.
6. **Selecting whole streets** („brutální klikačka“). Default: keep „Uzavřít navazující úseky“. No new whole-street tool.
7. **Is the „rozdělení na časti“ remark about D-14?** Default: yes, so D-14 is archived.
8. **The one-line datová-schránka note on D-08.** Default: keep one line (the no-authority principle). Remove it if the team confirms „info není potřeba“ applies to it too.

## DO NOT

- No AI features or wording. No „live“, no real-time badges, no confidence %, no date recommendation or "best/worst day".
- No brand red #F41E1F or red-700 #D0151A in map data. The congestion reds are the 4 tokens only.
- No colour-only meaning.
- No IDs or coordinates in the UI.
- No 3D by default.
- No lorem ipsum. No real applicant company names.
- No interactive elements in hover cards. No model-status rows on screens. No closure type.
- Do not edit archived frames. Do not add phone states. Do not delete frames.
