# Review findings: evidence log for REFACTOR-PROMPT.md

Sources:
- the raw transcript `transcript.txt` (read end to end);
- the five analyst reports `analysis-part1.md` … `analysis-part5.md`;
- `design.pen`, read only, through pencil `Get`, `Export` and `TakeScreenshot`;
- the prototype on `origin/dan/simulation`, mainly `closure-simulator/src/traffic/TrafficMap.tsx`, `TrafficView.tsx`, `segments.ts` and `route-optimizer/src/viz/buildings.ts`.

Note on the prototype path: the brief points to `route-optimizer/src/viz/`. That folder holds only the zoomed-in particles, signals and 3D buildings. The map the team demoed, with the hover card, „Spočítat dopad“, the progress bar, the teleport count and „Provoz | Změna“, is `closure-simulator/src/traffic/` on the same branch. There is no local `dan/simulation` branch; use `origin/dan/simulation`.

Classification used below:
- **DECIDED**: stated, then confirmed or not contested, with an explicit „jo / ok / súhlasím / tak jo“.
- **LEANING**: proposed by one person, nobody objected, no explicit confirmation.
- **OPEN**: contested or cut off.

---

## 0. How the reviewers referred to screens (corrects Part 1 and Part 2)

The design file has page frames „00 Tokens“, „01 Komponenty“, **„02 Desktop – hlavní scénář“** (row 1: D-01…D-06, row 2: D-07…D-12), „03 Telefon“, „04 Desktop – další stavy“ and „05 … rozšíření“.

| Quote | Means | Verdict on analysts |
|---|---|---|
| „v té dvojce … ta hustota těch zácp“ ("on the two … the congestion density") | page **02**, i.e. the traffic map D-01 (and D-02) | Part 1 read „dvojka“ as screen D-02. **Corrected**: „dvojka“ is page 02. The finding itself is unaffected. |
| „druhá sklína v dvojce. Ano, vyber ulici.“ ("second screen in the two, pick a street") | D-02 `gjakD` | Part 1: confirmed. |
| „To je první v druhém řádku ve dvojce.“ ("first in the second row of the two") | D-07 `b84tkh` (row `KForq` starts with D-07) | Part 2: confirmed. |
| „Ta psáče nahoře doprava vlastní silnice plánované uzavírky …“ ("the tabs at the top: Doprava, Vlastník silnice, Plánované uzavírky") | the map-mode switch `TkOVP` at top-LEFT | Part 1 read it as "red top right / CTA". Part 2 read „nahoře doprava“ as "top right". **Both overturned**: „Doprava“ is the first tab's label, not "to the right". |

---

## 1. Congestion colours: green → red (DECIDED)

- **Quote:** „ta hustota té těch jako zácp je prostě nestandardní barva, takže prostě rozdělit do congestion levels green to red.“
  - Translation: "The congestion density uses a non-standard colour, so split it into congestion levels from green to red."
  - Nobody objected to the colour change. The debate that followed was about **quantifying** the legend, not about the colours (see §2).
- **Analysts:**
  - Part 1 said "the design uses a purple ramp". **Confirmed.** Tokens `traffic-1…5` = #8C7BC4 → #2E1A66, and the D-01 export shows purple lines.
  - The brief's note "Part 1 calls it purple, but the reviewers say red" is **not a contradiction**. Purple is the current design. Red is (a) the requested end of the new ramp and (b) the brand chrome discussed in §3.
- **Prototype:** `TrafficMap.tsx` already colours traffic green → red:
  - `trafficColor` interpolates on the travel-time ratio (current ÷ free-flow): 1× #358475, 1.15× #a6aa55, 1.45× #e4a146, 1.9× #cf5a3d, 3× #9f3335.
  - The legend reads „Doba jízdy vůči volné silnici“ with ≤1× / 2× / ≥3×.
  - So the team wants the design to match what the demo already does.
- **My check of the prototype ramp:**
  - #a6aa55 is 2.24:1 and #e4a146 is 2.01:1 against the basemap land #F4F4F2. Both fail the brief's 3:1 line rule.
  - Under deuteranopia/protanopia, steps 2 and 3 collapse (ΔE 16 / 9; Machado 2009 simulation).
  - **It cannot be copied as is.**
- **Replacement ramp:** a 4-class ramp with monotonic lightness, verified by script:

  | Class | HEX | vs land #F4F4F2 | vs white | L* |
  |---|---|---|---|---|
  | plynulý | #2E9A4B | 3.27:1 | 3.60:1 | 56 |
  | zhuštěný | #B35F00 | 4.19:1 | 4.61:1 | 49 |
  | pomalý | #9C2F22 | 6.71:1 | 7.39:1 | 36 |
  | kolona | #561010 | 12.91:1 | 14.22:1 | 17 |

  - Adjacent ΔE: normal 81 / 31 / 27, deutan 29 / 24 / 25, protan 18 / 31 / 21, tritan 90 / 17 / 28.
  - ΔE to red-700 #D0151A is ≥ 28 for every class. No class uses the brand reds.
  - Why 4 classes and not 5: a 5th step cannot keep ≥ 3:1 **and** a lightness gap that stays visible to colour-blind users; with five steps, deutan ΔE fell to 5. The review asked for "levels", not five of them.
  - Non-colour cues:
    - the hover card names the class in words;
    - the legend uses words;
    - lightness is monotonic.
- **Contradiction with PROMPT.md:** PROMPT says "No red, and no brand red, in map data" and specifies a purple ramp. **The review wins for the congestion ramp only.** Brand red #F41E1F and red-700 #D0151A stay banned from the map.

## 2. Legend: tiny, no numbers (DECIDED)

- **Quotes:**
  - „je ta legenda strašně jakoby verbose. Model, nekalibrováno, k čemu mi je tohle … nepotřebuji tyhle věci. Jo, prostě malililinká legenda. Prostě jenom ta legenda zahuštění třeba.“
    - Translation: "the legend is terribly verbose. 'Model: uncalibrated', what do I need that for … I don't need these things. Just a tiny legend, maybe just the congestion one."
  - „ty čísla jsou relativně vůči té silnici … když máš dálnici, tak tisíc vozidel za hodinu je v pohodě, ale když máš malou silnici …“
    - Translation: "the numbers are relative to the road: 1000 veh/h is fine on a motorway, not on a small street."
  - „Ty dokážeš jako rank based mode, ale ty nevíš, jako kolik je mezi tím“
    - Translation: "you can do a rank-based mode, but you don't know how much lies between the steps."
  - „bych si skóre dal tak, aby keď na to … ukážeš, tak si to vieš dohľadať … namiesto tej legendy“ (garbled)
    - Translation: "I'd put the score where you point, so you can look it up, instead of the legend." Medium-low confidence.
  - „Dobré, takže teď je legenda do píče a nechat jenom jako prostě toto, jo.“
    - Translation: "OK, so the legend is crap; keep just this."
  - For D-07: „legenda … výrazně méně, méně, bez změny, více, výrazně více, mi přijde zase jakoby irelevantní … musí se to týkat relativně vůči velikosti té cesty … nedává smysl tam kvantifikovat té legendě.“
    - Translation: "the legend's 'much less … much more' is irrelevant; it has to be relative to the road's size; quantifying it in the legend makes no sense."
- **Analysts:**
  - Part 1: confirmed (medium). I raise it to DECIDED: the topic was closed explicitly and repeated for D-07.
  - Part 2: confirmed for D-07.
- **Design:**
  - The D-01 legend `f7C03B` and D-02 legend `Pa5fz` (component `Jarr4`) contain all of these:
    - the 5-step ramp;
    - „Intenzita · šířka čáry (voz/h)“ with < 300 / 300–800 / 800–1 500 / > 1 500;
    - „Obousměrné ulice = dvě rovnoběžné čáry“;
    - „Model: nekalibrováno · v 07:00 pod měřením na 10 z 11 sčítačů · Podrobnosti“.
  - The D-07 legend `xj2D6` has five numeric classes, plus the closure, the detour and the model row.
- **Resolution:**
  - The ratio-based ramp is already relative to each road's free flow, which answers the "relative to the road" objection.
  - The legend shows only words: plynulý / zhuštěný / pomalý / kolona.
  - The numbers move to the hover card: voz/h and km/h per direction.

## 3. Brand chrome red/black: keep (DECIDED)

- **Quote:** „… jsou jakoby jiný designér … Jo, ale já si myslím, že to sedí jakoby do té barvy, … jejich barva jakoby červeno-černá. Je ten design systém jejich. To bych nechal být. Tak to tím pádem jasné.“
  - Translation: "[the mode tabs] look like a different designer … but it fits their colours, their red-black; it's their design system. I'd leave it. Clear then."
- **Analysts:** Part 1 kept it (correct), but attributed the remark to the "top bar and CTA top right". **Corrected**: the remark is about the mode switch `TkOVP` (black active chip) versus the red panel chrome.
- **Design:** the active mode chip is filled black. The panel has a red brand bar, a red tab indicator and a red-700 CTA. **No change.**

## 4. Too much text, tutorial out, floating panel stays (DECIDED)

- **Quotes:**
  - „my přijde, že to je hrozně moc textu … cluttered.“ ("way too much text, cluttered")
  - „určitě tady nemusí být toto ten tutoriál. To je pi(čovina).“ ("this tutorial definitely doesn't need to be here; it's rubbish")
  - „Jo, a s tím floatingem chtěl bys to nějak řešit, nebo jako kdybychom oddělali víc prostě spoustu toho textu, asi v pohodě. Tak jo.“ ("do you want to change the floating thing, or if we removed a lot of the text it's probably fine? OK.")
  - On D-02: „Ty elementy, které už jsme zhodnotili … pro všechny ostatní, který budou všude jinde, platí úplně to stejný.“ ("what we said about these elements applies everywhere else too")
- **Analysts:**
  - Part 1 left floating vs split view open (medium-low). **Overturned**: the question was answered „Tak jo“, so the floating panel stays.
  - Part 1's split-view idea is rejected.
- **Design:** the D-01 panel `q8Sas` contains:
  - the search;
  - „Nová uzavírka začíná výběrem úseku“ plus an explanation;
  - a 4-step tutorial list;
  - the info box „Zobrazeno: modelovaný provoz … Barva čáry = zpomalení, šířka = počet vozidel …“ plus the model row;
  - the CTA „Navrhnout uzavírku“.

  D-02 `TVIkP` adds a preview box with an explanation of how the card works („Stejná karta se zobrazí po najetí myší, fokusu klávesnicí i klepnutí.“). That is dev-note text shown in the UI. D-06 does the same: „Po dokončení se zobrazí výsledek a fokus se přesune na jeho nadpis …“.
- **Multi-step form:** „to může být jako v těch krocích, když vybereš už ten úsek, tak prostě jako multistep formulář“ ("could be in steps once you pick the segment, a multi-step form"). **LEANING**: one speaker, nobody objected.

## 5. "Model: nekalibrováno" rows: remove (DECIDED)

- **Quote:** „tam jsou prostě věci typu jako model nekalibrován, zase takový ty AI slop sračky, který prostě měly jít pryč.“
  - Translation: "there are things like 'model uncalibrated', again that AI-slop crap that should go."
  - See also §2.
- **Design:** the model-status row `tBM3j` appears in the legends, the panels, the hover card, the KPI blocks, D-15, D-16, D-18 and D-19. That is at least three places per screen.
- **Contradiction with PROMPT.md:**
  - PROMPT says "Synthetic or uncalibrated data is always labelled right next to the number it affects."
  - **The review wins.** The rows go from every screen and the status lives only in „Podklady“.
  - Lead's reconciliation: the result heading carries the two words „modelový odhad“. This keeps the honesty principle without the sensor-count text. That is my choice, not the reviewers'.

## 6. Hover card: hover to inspect, click to select, nothing clickable inside (DECIDED)

- **Quotes:**
  - On seeing the prototype: „O, takhle on hover. … to se mi líbí. To tak jo, tak to dáme on hover.“ ("Oh, on hover like this … I like it. OK, we'll do it on hover.")
  - „já bych jako nejdřív … gatenul za nějakým výběrem, jakože si vybereš, co chceš všechno uzavřít … OK, to zní dobře.“ ("first gate it behind a selection: you pick everything you want to close. OK, sounds good.")
  - „Hover prostě bude mít karty, … metadata o tom, co to je za ulici a jaké je to směr, že to budou úseky … Ne celý ulic, ale úseky. A vlastník tam bude. A to je všechno. Ale tím pádem tam … nesmí být žádný interaktivní elementy na té kartě … Tam jak je kontakt třeba dole, tak na to se nedá kliknout. … Dobré, zjednodušit prostě. Prostě to jde pryč.“
    - Translation: "On hover there will be cards with metadata: which street and which direction; they'll be sections, not whole streets. The owner will be there. That's all. So there must be no interactive elements on the card. The contact at the bottom can't be clicked. Simplify; it goes."
  - „Možná jediná dobrá věc je Město Olomouc je super.“ ("Maybe the only good thing: 'Město Olomouc' is great.")
- **Analysts:** Part 2 confirmed. Part 1's „Model nekalibrováno“ point is confirmed.
- **Design:** the hover card `AB8Dq` / component `oNJGm` variant `usek` (`Z5zWQ`) contains:
  - „Tylova“;
  - „v úseku tř. Spojenců – tř. Svobody“;
  - „Pracovní den · 7:00 (model)“;
  - two direction rows „640 voz/h · 31 km/h“;
  - the model row with „Podrobnosti“ (a link);
  - the owner chip „Město Olomouc“;
  - „Správce: Statutární město Olomouc, odbor dopravy“;
  - „Kontakt“ (a link).

  The variants `planovana-uzavirka` and `zamceny-kontakt` contain „Kontakt na žadatele“ and „Přihlásit se“, both interactive.
- **Prototype:**
  - The `describe()` hover text is: name · direction; extent „u X ↔ u Y“; „640 voz/h · 31 km/h“ (or „±n voz/h oproti jízdě bez uzavírky“ in Změna mode); and the hint „Kliknutím uzavřít oba směry“.
  - Hover highlights the whole section. A click toggles the section.
  - **There is no owner in the prototype hover yet.** The owner data sits on branch `origin/omar-csv-owners` („Also je tam jeden branch s tým CSV. Podľa majiteľov.“).
  - **Bug to flag for the developers:** `segments.ts` `location()` falls back to „49.59000° N, 17.25000° E“ coordinates, and the pick card prints „ID v síti“. Both break the no-IDs/coordinates rule.
- **Contradiction with PROMPT.md:**
  - PROMPT asked for "owner chip, road manager name, and 'Kontakt' link" and "same content on hover, keyboard focus and tap".
  - **The review wins**: no link, no manager line.
  - Contact details move to the panel (D-03 card „Koho kontaktovat“ is archived; reviewer and applicant panels keep their contact blocks).

## 7. Selecting many segments ("brutální klikačka") (OPEN)

- **Quote:** „to není celá ta ulice. Jakože kdyby jsi chtěl uzavřít fakt celou, musíš prostě tady, tady, tady … strašná klikačka“ ("that's not the whole street; to close all of it you have to click here, here, here … terrible clicking"), then „to teďka nefixnám“ ("I won't fix that now").
- **Design:** D-05 already has „Uzavřít navazující úseky“ (extend along the street), which addresses the complaint. **Keep it**; the prototype lacks it.
- **Manual street entry:** the Slovak reviewer said „môžeš dať aj manuálne tú ulicu, aby si nemusel klikať“ ("you can also enter the street by hand so you don't have to click"). Search stays in the panel. **LEANING.**
- Part 2's "search must move out of the card" (low confidence) is **rejected as noise**. The garbled quote cannot carry a requirement.

## 8. D-07 impact: total vs change modes, simpler sidebar (DECIDED)

- **Quotes:**
  - „To je delta dopravy. To je hodně dobrý view, ale neříká ti, kde vznikají ty ucpávky reálně … tohle bych … nechal jako jednu z těch dvou možností, kde se ti … může zobrazit dopad buď jako celý provoz, anebo jako změna.“
    - Translation: "That's the traffic delta. A very good view, but it doesn't tell you where the jams really form. I'd keep it as one of two options: show the impact either as total traffic or as change."
  - „přijde mi ten sidebar … přeplácaný. … ty metriky … jsou takhle jako ve sloupcích … trošičku předizajnovat simplicity.“
    - Translation: "the sidebar is overloaded; the metrics in columns; redesign a bit for simplicity."
- **Analysts:** Part 2 confirmed.
- **Design:** D-07 contains:
  - three KPI tiles in columns (+412 voz·h, 38 s, 278 cest);
  - the model row;
  - the two lists „Kam se doprava přesune / Kde ubude“ with 9 rows;
  - „Odeslat k posouzení“ and „Upravit návrh“.

  There is no total/change switch.
- **Prototype:** after a result, the panel shows a `radiogroup` „Provoz | Změna“. The map label switches between „Provoz s uzavírkou“ and „Rozdíl proti jízdě bez uzavírky“. There are **2 KPIs**: „Změna času všech vozidel (voz·h)“ and „Změna počtu nedojetých cest“. „Největší změny intenzity“ sits in a collapsed `<details>`. The prototype has no "38 s per diverted vehicle" figure.
- **Data inconsistency found:** D-07 shows +412 voz·h **and** „278 cest · v modelu nezačaly“. In the prototype, unstarted trips trigger the warning that **replaces** the voz·h KPI (D-16's logic). Flagged as an open question; default: D-07 shows the second KPI as „Nedokončené cesty“ without „nezačaly“.

## 9. Detours invisible on the D-07 map (DECIDED as a fix; highest priority)

- **Quote:** „Nějaká ta objížďka, co tam bylo … Já jsem [viděl] v legendě, ale na té mapě jsem to neviděl.“
  - Translation: "some detour, I saw it in the legend, but not on the map."
  - The transcript reads „dělal“ ("did"); „viděl“ ("saw") is the likely word. Said during the walkthrough with the outside listener.
- **Analysts:** Part 4 "LOW-MEDIUM; D-07 shows no route lines". **Confirmed** by my 1440 px export of D-07: no detour lines or badges, although the legend lists „Objížďka (číslo trasy)“. The detour layer `u6ENNb` is hidden (`enabled:false`) in the detail map `p9Yu8q`.
- **Priority quotes:**
  - „nejdůležitější pro nás je ten hlavní scénář a ty objížďky“ ("the most important thing for us is the main scenario and the detours"), said twice.
  - The closing line: „Takže hlavní scénář a objížďky jsou pro nás nejdůležitější.“
- **Prototype:** no detour routes are drawn. It only reports `noDetour` and shows the status „Počítám objížďky“. **D-15 is ahead of the prototype.** Note in the dev notes.
- Part 4 said D-15's buttons were „Uložit návrhy / Odmítnout“. **Rejected**: the real buttons are „Uložit objížďky“ and „Obnovit návrh“.

## 10. D-08 "Odesláno": keep "Stáhnout žádost", cut the info blocks (DECIDED / LEANING)

- **Quote:** „Jako je tady stáhnout žádost, to je super … Posuzovatel klidně méně informací. Tady ten info, info, info asi není potřeba ani asi to, co dál není potřeba podle mě.“
  - Translation: "'Stáhnout žádost' (withdraw request) is great … the reviewer block can have less info; this info, info, info probably isn't needed, nor the 'Co dál' (what next) block."
- **Analysts:** Part 2 put this on D-07. **Corrected**: D-07 has neither element. „Stáhnout žádost“ and „Co dál“ exist on D-08 `LjHW8` (and on the D-11 and D-11b panels).
- **Design bug:** the D-08 toast „Uzavírka odeslána k posouzení“ carries a „Zkusit znovu“ (retry) action on a success message.
- **Classification:**
  - Keep withdraw: **DECIDED**.
  - Remove „Co dál“ and shorten the reviewer block: **DECIDED**.
  - Shorten the datová-schránka note to one line: **LEANING**. The reviewer said "probably". The no-authority principle (§12) needs one line somewhere.

## 11. Road-owner mode: remove for now (DECIDED)

- **Quotes:**
  - „Je to cool feature, ale nemyslím si, že sa to v živote využije tak moc“ (Slovak: "cool feature, but I don't think it'll be used that much")
  - „… já bych ho dal někam třeba doleva dolů, těm toglům … 2D, 3D, 3D budovy …, ale asi možná bych to zatím dal pryč. Ať … děláme o věc míň. — Jo, jo, opravdu okej.“
    - Translation: "I'd put it bottom-left with the 2D/3D toggles … but maybe remove it for now, so we do one thing less. Yes, really OK."
- **Analysts:** Part 2 high. **Confirmed.**
- **Design:**
  - D-03 `KB8yY` is the owner mode with the legend in km and the card „Koho kontaktovat“.
  - D-14 `P0tRBn` also uses the owner legend.
  - The mode switch `TkOVP` has 3 options; `rOdhP` is its phone version.
- **Contradiction with PROMPT.md:** PROMPT D-03 and the owner map mode are **overridden**. They move to „Budoucí rozšíření“. The owner stays on the hover card and in the derived „Posuzovatel“ line. The mentor walkthrough confirms that this derivation is core: „když třeba uzavřeme toto, tak vidíme, že to půjde na kraj“ ("if we close this, we see it goes to the region").

## 12. Role chip → profile icon; the app is not a formal channel (DECIDED); button wording (DECIDED to rename, labels OPEN)

- **Quotes:**
  - „Žadatel. To asi nebude jako výběr, ne? … Tam asi nebude seznam možných žadatelů.“ ("'Applicant' won't be a picker, right? There won't be a list of applicants.")
  - „Ta apka nemá žádnou autoritu v tomhle. V tom procesním řízení prostě.“ ("The app has no authority in the formal procedure.")
  - „nechceme, ať prostě ti lidi na úřadě najednou mají dva systémy“ ("we don't want the office to suddenly have two systems")
  - „… nahoře nějakou ikonku jako profilu. — Sure, sure.“ ("… some small profile icon at the top. Sure, sure.")
  - „věci typu navrhnout uzavírku a odeslat k posouzení, tak prostě přejmenovat na něco víc jasného. … by měly být dvě možnosti. Jedna uložit to finální a uložit jako …“ ("things like 'propose a closure' and 'send for review': rename them to something clearer … there should be two options: save final and save as …")
  - „Já bych to klidně nedělal jako odeslat k posouzení, ale … uložit předběžný.“ ("I wouldn't make it 'send for review', but 'save preliminary'.")
- **Analysts:** Part 1 confirmed (medium). Part 2 confirmed. Exact labels were never agreed.
- **Design:**
  - The header role chip `ecVYZ` reads „Žadatel · Stavby Haná s.r.o. ▾“ (component `R3Z1cg`, 4 roles × 3 states).
  - The CTAs are „Navrhnout uzavírku“ (D-01) and „Odeslat k posouzení“ (D-07, D-16, D-16b).
  - D-08's heading is „Odesláno k posouzení“.
- **Contradiction with PROMPT.md:** PROMPT's role chip and „Odeslat k posouzení“ are overridden. Default labels: „Uložit rozpracované“ and „Uložit a sdílet s posuzovatelem“ (see Open questions). The statuses stay.
- **Invite flow for organisations** („všichni, kdo dostanou invite“, "everyone who gets an invite"): future idea, DEFER.

## 13. D-04 planned closures: keep as the "ghost view" (DECIDED); the main map gets a day + hour picker (DECIDED)

- **Quotes, in order:**
  - „Ne, ne, ne, to nemůžeš, protože máš obrovský range, ta simulace v jednom bodě. Koukej, dokonce v jednu hodinu.“ ("You can't [show traffic there]: the range is huge, and the simulation is one point, even one hour.")
  - „ten slide tu klidně může zůstat, ale … pokud se chceš pojď na tu simulaci, tak si prostě musíš zvolit konkrétní den v tom daném rangi a to ti spustí tu simulaci.“ ("the slider can stay, but to get to the simulation you pick a concrete day in that range and that runs the simulation.")
  - „Já bych dal, že prostě tam bude místo pracovní den … datum a když to … naklikneš, tak se otevře kalendář … kterýkoliv den chceš, jakoukoliv hodinu.“ ("Instead of 'Pracovní den' there'll be a date; click it and a calendar opens: any day, any hour.")
  - Slovak reviewer: „ten view není vôbec useless … vidieť reálne všetko naraz, nielen v jeden špecifický deň … ten view by som nerušil … ghost view toho, čo všetko tam existuje … nie som proti kalendáru a nie som proti, aby tomu rovno hádzalo tie uzavierky tam … A tú screenu by som ale nerušil.“
    - Translation: "That view isn't useless; you see everything at once, not just one day. I wouldn't remove it. A ghost view of everything that exists. I'm not against the calendar, nor against dropping the closures straight onto [the traffic map]. But I wouldn't remove that screen."
  - Answer: „Súhlasím. Súhlasím.“ ("I agree.")
- **Analysts:**
  - Part 3 and Part 5 F2: confirmed.
  - Part 5 F1, "you don't even need the range": **context corrected.** „Ani nepotřebuješ ten range“ is about the **simulation input** on the main map (one day + hour instead of a range). It is not about D-04's period control. Part 3 "keep the range" refers to D-04's period. **Both stand. No contradiction.**
- **Design:**
  - D-04 `nX5IM` has the period „12. 4. – 12. 7. 2027“, the „Další 3 měsíce“ control and month chips `UIsIt`, plus a week-grouped list. It has no day or hour control.
  - D-01's hour slider `R7R4f` (component `fyq2c`) has the header „Pracovní den · 7:00“ and „Modelová hodina“, exactly the label the reviewer wanted replaced.
  - The D-04 → "simulate a day" path is missing (Part 3 GAP, **confirmed**).
- **Prototype:** the hour slider is labelled „Mapa · pracovní den“. The model has **no dates**, only a typical weekday per hour (`windowFor(hour)` = h−1 … h+2). A date picker therefore changes which other closures are active; it cannot change demand. That goes in the dev notes and the Open questions.

## 14. Per-day impact for multi-day closures (DECIDED; the exact UI is my design)

- **Quotes:**
  - „zhodli jsme se na tom, že prostě ty si vybereš jako range a ty si můžeš ho po dnu proklikat, jak ta doprava bude vypadat.“ ("we agreed: you pick a range and click through it day by day to see the traffic.")
  - Caveat: „Pokud zvládneme zrychlit tú simuláciu.“ ("if we manage to speed up the simulation") — answered with „na demo je to instantné“ ("for the demo it's instant").
  - „… tady někde musí být výběr těch dnů, kdy ta uzávěrka teda bude platit. A pro každý den si teda bude počítat, … co se děje s tou dopravou.“ ("there must be a selection of the days the closure applies on, and for each day it computes what happens to traffic.")
  - Reviewer flow: „tady zase ideálně musí zase být jednotlivé dny“ ("here again ideally individual days") and „Když se uzávěrka bude třeba na týden, tak se to musí rozkouskovat na jednotlivé dny“ ("if the closure is for a week, it must be split into individual days").
  - Reason: „během toho týdne se ty závěrky můžou úplně změnit“ ("during that week the [other] closures can change completely").
- **Analysts:** Part 5 F5 HIGH. **Confirmed.**
- **Design:** D-05 has only „Termín od–do“ and „Denní okno“. D-07 and D-10 show one aggregate. Part 5 claimed D-05 has "reason, attachment" and D-07 "Upravit záměr". **Rejected**: neither exists; D-07 says „Upravit návrh“.
- **Rejected alternative:** an automatic "worst day" finder. „Proč … nemůžeš vzít ten nejhorší možný čas a ukázat?“ ("why not just take the worst time and show it?") was countered: „Není to jednoduché, kdyby se ti náhodou překrývalo více uzavírek.“ ("not simple if several closures overlap") — „okej, to beru“ ("OK, I accept that"). This also keeps PROMPT's "never recommend a date".

## 15. Closure type: defer (DECIDED)

- **Quotes:**
  - „Teda ten typ uzavírky, ale divná věc za mě hodně.“ ("The closure type is a very odd thing for me.")
  - „Typ uzavírky, tiež som na tom pozal, že to mega teraz by som neriešil, ale dal tak futuro.“ ("Closure type, I looked at it too; I wouldn't deal with it now, put it as future.")
- **Analysts:** Part 4 and Part 5 confirmed.
- **Design:** `PFtuu` appears in D-05. „částečná (1+1)“ appears in the summaries of D-06, D-08, D-09, D-10, D-11, D-11b, D-12, D-13, D-14, D-17 and D-19.
- **Prototype:** it closes one direction or both. There is no type.
- **Contradiction with PROMPT.md:** PROMPT's field „typ (úplná / částečná / 1+1)“ is overridden. Direction is chosen by selecting one or both directions.

## 16. Reviewer flow D-09 → D-11b: keep, lighter (LEANING); "is it needed for the demo?" (OPEN)

- **Quotes:**
  - „Moja otázka je, či tie view reálne potrebujeme riešiť na toto demo“ ("my question is whether we really need these views for the demo")
  - „A to schválí, může být reálně i jeden button, lebo se to schválilo mimo.“ ("approving can really be one button, because it was approved outside")
  - About D-11 and D-11b (applicant or reviewer records the decision): „Mně se líbí toto.“ ("I like this.") and „to je už asi v chilu“ ("that's fine")
- **Design:**
  - D-10 has a radio, a comment, „Č. j.“, a note, „Zaznamenat rozhodnutí“ and „Pouze prohlížím“.
  - D-11 is a dialog with 4 fields.
- **Copy bugs found** (component default text leaking):
  - D-10, D-11 and D-05 show „Zobrazí se posuzovateli i v plánovači.“ and the error „Vyplňte název práce.“ under unrelated fields.
  - D-11b shows „Převzato z profilu · kontaktní osoba Jana Dvořáková“ under „Č. j.“ and „Komentář“.
  - D-12's timeline labels a **Město** closure „Zaznamenal posuzovatel · SSOK“ and puts provenance on the „Rozpracováno“ and „Čeká“ steps.
  - D-19 has the same SSOK provenance on every step.

## 17. 3D buildings: must have (DECIDED)

- **Quote:** „ty 3D budovy vyzerajú. Jsou tam čtyři budovy, jsou sexy. Dám, takže 3D budovy must have.“ ("the 3D buildings look good. There are four buildings, they're sexy. So 3D buildings are a must-have.")
- **Analysts:** Part 5 high. **Confirmed.**
- **Design:** D-17 `VFffd` contains:
  - about 15 extrusions, in a top-down view rather than tilted;
  - the wrong legend (planned closures);
  - an explanatory chip;
  - a panel info note;
  - the toggle on.
- **Prototype:** `buildings.ts` extrudes from zoom 14, colours #e6e3de → #c4bfb7 at opacity 0.82, inserted **below** the road layers. `PitchToggle` **auto-tilts once at zoom 16.5**, which conflicts with PROMPT's "3D off by default". Note for the developers.

## 18. Secondary screens and priority (DECIDED: priority; LEANING: what to archive)

- **Priority quote:** „Ale … uděláme tu práci nejdůležitější. Takže pro nás je nejdůležitější hlavní scénář. — Ano. — A plus ty objížďky. — Ano. … To je všechno.“ ("we'll do the most important work: the main scenario, yes, plus the detours, yes … that's all.")
- **„Jak už je další stavy, to je podle mě na nic, I guess“** ("the other states are useless, I guess"): LEANING, about page 04/05 states.
- **„To je to rozdelenie na tie časti mesta, časti ulice. To je podľa mňa tak nepodstatné, že to tam nemusí byť“** ("that split into parts of the city / street is so unimportant it needn't be there"): most likely D-14, which splits Closure B by owner (Město 0,7 km / Kraj 0,5 km). LEANING; the screen is uncertain.
- **„to je asi taky nepotřebujeme, … nějaké random věci“** ("we probably don't need that either, some random stuff"): likely page 05 (D-18, D-19). LEANING.
- **The mentor:** „tyhle věci bych … zmínil … jako budoucí rozšíření na té prezentaci“ ("I'd mention these as future extensions in the presentation"), about the police hand-over, multi-closure coordination and the open-case messaging. Supports moving D-18 and D-19.
- **Analysts:** Part 4 treated this as a deck-only decision. **Corrected/extended**: it also justifies archiving D-19 and D-18 in the design.

## 19. Phone: ignore for now (DECIDED; all five analysts missed it)

- **Quote:** „My jsme si trochu pohnout, protože strašně screenů, a on si vygeneroval ten slopák. Tak mobil odignoruj. — To jako jasně, no, to je pravda.“
  - Translation: "We need to move on, so many screens, it generated this slop. So ignore mobile. Sure, that's true."
- **Consequence:** phone frames get only mechanical propagation (tokens, removed rows, renamed buttons). No new phone states.
- Part 4 quoted the nearby „to je na mobil“ but **missed this instruction.** No analyst listed it.

## 20. Noise not promoted to requirements

- SUMO teleports and the 300 s timeout: a model parameter.
- Simulating 1/10 of the vehicles ×10: a performance idea.
- The cache and request limit; the coffee; the mentors; the slide order.
- „Plánování údržby“ (Part 2 #7): the reviewer misread the screen. No such text exists in design.pen (verified with Get).
- „Nechápu telefýn“ (Part 4 F8): unintelligible.
- The open-case messaging and the closure-type recommendation: future ideas for the deck.

---

## Analyst scorecard

| Claim | Verdict |
|---|---|
| P1: the traffic ramp is purple, wanted green→red | Confirmed (design tokens + export) |
| P1: the red/black comment is about the top-right bar/CTA | Corrected: it is the mode switch, top-left |
| P1: "dvojka" = D-02 | Corrected: page 02 |
| P1: floating vs split undecided | Overturned: floating kept („Tak jo“) |
| P2: „nahoře doprava“ = top right | Overturned: the „Doprava“ tab label |
| P2: „Stáhnout žádost“ and „Co dál“ are on D-07 | Corrected: D-08 (also D-11, D-11b) |
| P2: owner mode removed | Confirmed |
| P2: hover card non-interactive, owner kept | Confirmed |
| P3: keep the D-04 range | Confirmed (the D-04 period) |
| P4: detour not visible on D-07 | Confirmed (export) |
| P4: D-15 buttons „Uložit návrhy / Odmítnout“ | Rejected: „Uložit objížďky / Obnovit návrh“ |
| P4: future items for the deck only | Extended: also archive D-18 and D-19 |
| P5: "you don't need the range" vs P3 | Reconciled: different ranges |
| P5: D-05 has reason + attachment; D-07 „Upravit záměr“ | Rejected (Get shows neither) |
| P5: per-day impact HIGH | Confirmed, plus „zhodli jsme se“ in part 4 |
| P5: 3D must have | Confirmed |
| All: phone | Missed „mobil odignoruj“ |
