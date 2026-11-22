# Who permits a road closure in the Olomouc simulation – by road

`closure-authority-olomouc.csv` has one row per OpenStreetMap road and municipality: 11,259 rows, 1,507 km, 139
municipalities. It covers every road the traffic simulator uses, every other road inside the city of Olomouc, and
every road a cached detour runs on. Each row says which office permits a closure there, who owns and maintains the
road, and who else the office must consult. Built 22 Nov 2026 by `build.py` (`uv run build.py`; downloads are cached
in `.cache/`).

Companion to [road-closures-who-decides.md](../road-closures-who-decides.md). ⚠ = not verified against a source.

## Scope

The scope copies `route-optimizer/scripts/build_data.py`. If its zones, buffer or filters change, change the
constants at the top of `build.py` too.

| `sim_scope` | Area | Roads | Rows | km |
|---|---|---|---:|---:|
| `city_streets` | The 61 microzones + 0.02° buffer (≈ 1.5–2 km) – Olomouc and the edges of the villages around it | All drivable roads (`CUSTOM_FILTER`) | 5,564 | 593 |
| `region_skeleton` | 25 km circle (`REGION_KM`), outside the buffered zones | Motorway, trunk, primary, secondary + ramps (`REGION_FILTER`) | 2,769 | 697 |
| `olomouc_only` | City of Olomouc | Roads the simulator leaves out (service, pedestrian, private …) – kept from the first version | 2,926 | 217 |
| `detour` | Anywhere | Roads a cached detour (`route-optimizer/public/detours/cache`, `…/examples`) runs on and that are not in the rows above | 0 today – the 3 cached detours stay inside the city | 0 |

A road that crosses a municipal boundary or the edge of the simulation is split there: `segment_id` is then
`osm-way-<id>-<n>`, and all parts keep the same `osm_way_id`. Re-run `build.py` after new detours are cached.

Outside Olomouc the rule is the same, but the offices change with the place:

| Road | Office outside Olomouc |
|---|---|
| Class I | Krajský úřad of the kraj (one I/45 stretch near Dětřichov is in Moravskoslezský kraj) |
| Class II / III | The ORP office of the district: Magistrát Prostějova / Přerova, Městský úřad Šternberk, Litovel, Uničov, Lipník nad Bečvou, Konice … |
| Local road | The municipality's own office (Obecní úřad Bystrovany, Městský úřad Velká Bystřice …) – the municipality is the presumed owner |
| Unknown public road | Municipal office if it is a local road, ORP office if it is a public purpose road |

## The rule

The office that permits a closure (zákon 13/1997 Sb. §24) depends only on the road class (§40). The same office
also permits digging in the road (zvláštní užívání, §25) and sets the temporary signs (zákon 361/2000 Sb. §77(1)).

| Road class | Permits the closure | Legal basis | Owner / administrator in Olomouc | km in CSV |
|---|---|---|---|---:|
| Motorway (D35, D46, D55) | Ministerstvo dopravy | §40(2)(c) | State / ŘSD – Správa dálnice Morava or Správa Olomouc | 47.0 |
| Class I (I/35, I/46, I/55) | Krajský úřad Olomouckého kraje, odbor dopravy a silničního hospodářství | §40(3)(d) | State / ŘSD – Správa Olomouc | 41.0 |
| Class II and III | Magistrát města Olomouce, odbor stavební (as ORP office) | §40(4)(a) | Olomoucký kraj / SSOK | 74.5 |
| Local road (místní komunikace) | Magistrát města Olomouce, odbor stavební (as municipal office) | §40(5)(b) | City of Olomouc / maintenance TSMO | 300 (presumed) |
| Public purpose road (veřejně přístupná účelová komunikace) | Magistrát (as ORP office) | §40(4)(a) | Land owner | in the 159 km "owner unknown" |
| Private road, not public | No permit – the owner decides | §24 does not apply | Owner | 33.1 (OSM access=private) |

Km count both carriageways and ramps separately, so they are longer than the road itself.

The Magistrát desk is *oddělení dopravních a technických staveb a úřadů v dopravě* (seen on its temporary traffic
orders for local roads, e.g. SMOL/522426/2026/OS/DTSU/Cel). We assume the same desk handles class II/III ⚠.

**Before deciding, the office must consult (§24(2)):** the owner of the closed road, the owner of every road on the
detour, the municipality whose built-up area is affected, the railway operator where the road carries a railway or tram
(DPMO for trams), and the Police if the detour uses public roads. **After deciding, it must notify (§24(5)):** HZS,
ZZS, scheduled bus operators, the offices that permit oversize transport, the Police (Ministry of the Interior for
motorways), and the toll operator.

**A closure over several classes or areas** is one proceeding only when one office covers all of it; if a closure
crosses the areas of several offices, the office with the longest part decides (§24(3)). Otherwise each part needs its
own decision. Example: Schweitzerova 2024 needed both the Krajský úřad (Velkomoravská) and the Magistrát (the city streets).

## Findings

- **17. listopadu is a kraj road, III/03551** (with Holická, Wittgensteinova and Sladkovského). Owner Olomoucký kraj,
  maintained by SSOK. Its closures are permitted by the Magistrát, not the Krajský úřad.
- **Pražská – Foerstrova – Albertova became II/635.** ŘSD recorded the sections on 21 Jul 2026 with the reason
  "přečíslování silnice" and already lists Olomoucký kraj as administrator. Closures there now go to the Magistrát.
  ZABAGED still shows I/35 (57 rows flagged).
- **Velkomoravská and Lipenská are still I/35** (Velkomoravská shared with I/46), so the Krajský úřad decides. OSM
  tags them `635` / `635;646`, which disagrees with both ŘSD and ZABAGED (146 rows flagged).
- **24 numbered roads cross the city.** Everything else, about 460 km of streets, is the Magistrát's.

| Road | km | Main streets | Administrator (ŘSD ULS) |
|---|---:|---|---|
| D35 | 36.3 | motorway, east and south of the city | ŘSD – Správa dálnice Morava, SSÚD 5 Kocourovec |
| D46 | 9.8 | motorway to Prostějov | ŘSD – Správa Olomouc, SSÚD 5 Kocourovec |
| D55 | 0.8 | motorway to Přerov | ŘSD – Správa dálnice Morava, SSÚD 21 Přerov |
| I/35 | 19.8 | Velkomoravská, Lipenská, Tovární, Babíčkova | ŘSD – Správa Olomouc |
| I/46 | 14.6 | Brněnská, Chválkovická, Divišova, Šternberská | ŘSD – Správa Olomouc |
| I/55 | 6.6 | Přerovská, Týnecká, Rolsberská | ŘSD – Správa Olomouc |
| II/448 | 12.0 | tř. Míru, Dobrovského, Pasteurova, U Sv. Jana | SSOK |
| II/635 | 9.6 | Pražská, Foerstrova, Albertova, Ladova | SSOK |
| II/570 | 8.4 | Jižní, Keplerova, Jilemnického, Slavonínská | SSOK |
| II/446 | 7.3 | Lazecká, Dalimilova, Štěpánovská, Na střelnici | SSOK |
| II/435 | 4.6 | Dolní / Střední novosadská, Rooseveltova | SSOK |
| III/4432 | 9.7 | Dvorského, Svolinského, Selské náměstí, Švabinského | SSOK |
| III/03551 | 4.9 | Holická, 17. listopadu, Wittgensteinova, Sladkovského | SSOK |
| III/4436 | 4.4 | Hamerská, U cihelny, pplk. Sochora | SSOK |
| III/5709, 4464, 44610, 4359, 4463, 4433, 44319, 5704, 4438, 4465 | 12.9 | Bílkova, Jablonského, Sokolovská, B. Martinů, Týnecká, Řepčínská, Gagarinova, Letní … | SSOK |

## Columns

| Column | Meaning |
|---|---|
| `segment_id`, `osm_way_id` | OSM way (`-<n>` when split). Joins to the simulator network (`route-optimizer`, OSMnx edge `osmid`). |
| `name`, `osm_highway` | Street name and OSM road type |
| `sim_scope` | `city_streets`, `region_skeleton`, `olomouc_only` or `detour` – see **Scope** |
| `municipality`, `municipality_code` | Municipality the row lies in (RÚIAN name and code) |
| `orp`, `kraj` | ORP district and kraj (RÚIAN) |
| `road_class` | `D`, `I`, `II`, `III`, `local` (local or purpose road) or `private` |
| `road_number` | e.g. `I/35; I/46` (second number = concurrent road) |
| `category` | Plain-language class; for local roads: *presumed local road* (on city land or in the city's winter maintenance) or *owner unknown* |
| `permit_authority`, `legal_basis` | Office that permits a closure, special use and temporary signs |
| `road_owner`, `road_administrator` | From ŘSD ULS for numbered roads; city parcels / winter maintenance for local roads |
| `also_consult` | Who the office must consult under §24(2), incl. DPMO where a tram runs along or crosses, the railway manager at level crossings |
| `tram`, `rail_level_crossing` | From OSM |
| `city_land_share` | Share of the road on parcels owned or co-owned by the city (city data as of 31 Dec 2023) |
| `city_winter_maintenance` | Street name and category in the city's winter-maintenance plan |
| `class_source`, `uls_match_share`, `uls_sections` | Evidence: ŘSD section numbers the road was matched to and the share of its length |
| `zabaged_ref`, `osm_ref` | What ZABAGED and OSM say, for cross-checking |
| `confidence` | `high`: ŘSD confirmed by ZABAGED (or OSM where ZABAGED has no road); `medium`: one official source, or city land; `low`: inferred or needs checking |
| `notes` | Disagreements between sources and geometry matches to check |
| `length_m`, `mid_lat`, `mid_lon`, `wkt` | Geometry in WGS84 (EPSG:4326); `wkt` is the full line |

**On a map:** QGIS → *Add Delimited Text Layer*, geometry = WKT field `wkt`, CRS EPSG:4326, colour by `road_class`
or `permit_authority`. kepler.gl reads the `wkt` column directly. For pins only, use `mid_lat` / `mid_lon`.

## Data sources – what exists and where

### Used

| Source | What it gives | Access | Freshness |
|---|---|---|---|
| **ŘSD – Uzlový lokalizační systém (ULS)**, [geoportal.rsd.cz WMS_ULS](https://geoportal.rsd.cz/arcgis/rest/services/WMS_ULS/MapServer) layers 3/5/7/9/11/13 | The official register of motorways and class I/II/III roads: road number, section ID, class, administrator (*majetkový správce*), concurrency, date and reason of change. Layer 13 = local roads temporarily serving as a silnice (none in Olomouc). | Open ArcGIS REST query, no login | Updated twice a year (April = state 1 Jan, October = state 1 Jul); newest Olomouc record 12 Aug 2026 |
| **ČÚZK – ZABAGED**, [ZABAGED_POLOHOPIS layer 79 "Silnice, dálnice"](https://ags.cuzk.gov.cz/arcgis/rest/services/ZABAGED_POLOHOPIS/MapServer/79) | Numbered roads at 1:10,000 with number and class – cross-check. Layer 84 *Ulice* has all streets but no owner. | Open ArcGIS REST | Continuous, but lags ŘSD on Pražská |
| **ČÚZK – RÚIAN**, [layer 12 Obec](https://ags.cuzk.gov.cz/arcgis/rest/services/RUIAN/MapServer/12) | Official municipal boundary (Olomouc, code 500496) | Open | Current |
| **OpenStreetMap** via Overpass | Road geometry, names, `ref`, `access`, trams, level crossings; OSM way IDs as join key | Open (ODbL) | 21 Nov 2026 |
| **City of Olomouc ArcGIS**, [services3.arcgis.com/W4pu2xsRj3cVEctz](https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/) | `Zimní_údržba_komunikací_view` layer 4: 2,625 road sections the city clears in winter, with street name and priority (last edit 27 Nov 2025). `Pozemky_SMOl`: city-owned parcels (as of 31 Dec 2023). | Open | See dates |

### Found, not used (and why)

| Source | What it would add | Status |
|---|---|---|
| ŘSD geoportal: `PrevodySilnic` (road transfers), `PusobnostSSUD`, `OblastiUdrzby_Obvody`, `ParcelyRSD`, `Akce`, `PlanovaneUzavirkyIIaIII_2022` | Planned transfers (e.g. the rest of I/35 through Olomouc), ŘSD land, ŘSD works, planned closures | Listed on the [geoportal](https://geoportal.rsd.cz/arcgis/rest/services) but return no data without a login – ask ŘSD |
| ČÚZK [TN-ROAD (INSPIRE)](https://openzu.cuzk.gov.cz/opendata/TN-ROAD/TN-ROAD.zip) | Whole-country road network from ZABAGED | 746 MB zip (14 Oct 2026); the WFS redirects to terms – the ArcGIS layer above has the same content |
| City `Silnice_OA` | Motorways and class I only, from Data50 (1:50,000) | Coarser than ULS |
| Kraj [OpenData ArcGIS](https://gisint.kr-olomoucky.cz/int/rest/services/OpenData) – `silniční_mosty`, `plán_zimní_údržby_silnic_Olomouckého_kraje` | Bridges with road number and administrator; SSOK winter plan | Bridges only points; the winter-plan service exposes no layers |
| ŘSD [Silniční databanka](https://www.rsd.cz) | Same register as ULS, plus road lists and maps | ULS is its GIS form |

### Not open – ask for it

| What | Who has it | Why it matters |
|---|---|---|
| **Pasport místních komunikací** (the city's list of local roads and their classes) | City, odbor dopravy / TSMO | Only legal proof that a street is a local road (§40(5)(a)); separates local roads from public purpose roads in the 159 km marked "owner unknown" |
| **Ownership per parcel** (katastr nemovitostí) | ČÚZK – free one-by-one at [nahlizenidokn.cuzk.gov.cz](https://nahlizenidokn.cuzk.gov.cz); bulk only via paid remote access | Owners of purpose roads and private streets; the city parcel layer is from 2023 |
| **DTM Olomouckého kraje** (digital technical map) | Olomoucký kraj | Network data incl. transport infrastructure and its administrators; mainly for network owners |
| **Closure decisions themselves** | Magistrát notice board (no archive), Krajský úřad notice board, Ministry notice board (captcha), and the national traffic information system (JSDI / NDIC, [dopravniinfo.cz](https://www.dopravniinfo.cz)) ⚠ access rules not checked | What is closed now and who decided it – the other half of the app |
| City closure map API `api-cmsol1.olomouc.eu/mapa/dopravni-uzavirky` | City | Current closures on the city map; not tested |

## Method

1. Rebuild the simulator's area (see **Scope**) from the same zones and filters; clip each OSM road to it
   (driveways and parking aisles left out), add the city's other roads and the detour roads, and split every road
   at municipal boundaries (RÚIAN). ORP district and kraj come from RÚIAN at the road's midpoint.
2. Sample each road every 5 m and match the samples to ŘSD ULS lines within 15 m that run within 30° of the same
   direction. A road takes the class and number covering ≥ 50 % of its length.
3. A match is accepted for OSM major roads, or where the OSM `ref` agrees. A minor street (residential, service …)
   that runs under or next to a numbered road keeps `local` and is flagged – typically streets under the Velkomoravská
   flyover and service roads beside the motorway.
4. Roads with no ULS match but an OSM `ref` take the class from the number (1–2 digits = I, 3 = II, 4–5 = III), flagged
   low.
5. Remaining public roads in Olomouc: *presumed local road* if ≥ 50 % lies on city land or in the city's winter
   maintenance, otherwise *owner unknown*. Outside Olomouc there is no land data: streets (residential, unclassified,
   tertiary …) are *presumed local roads of the municipality* (low confidence), other roads *owner unknown*.
   `access=private/no` in OSM → `private`.

**Check:** in the 25 km area, CSV rows with the same number cover 97.7 % of ŘSD's motorways, 96.7 % of class I
and 97.9 % of class II roads (the gaps are mostly numbered roads OSM tags below `secondary`, which the simulator
leaves out too). Inside Olomouc, 98.5 % of the 142.6 km of ULS sections are covered by CSV rows with the same number. The
gaps are a II/635 – II/446 numbering mismatch on Lazecká (same class, same office) and a 300 m D35 junction branch
near Slavonín that OSM maps as `service` (flagged).

## Limits

- Local road vs public purpose road cannot be told apart from open data – both go to the Magistrát, but the owner differs.
- City land is from 31 Dec 2023; roads built or bought since then may be marked "owner unknown".
- 2,996 rows are `low` confidence: in Olomouc mostly small service roads with unknown owner; outside Olomouc (831)
  mostly village streets presumed to be the municipality's. 803 rows carry notes.
- Outside Olomouc the owners of local roads are presumed from the road type only – no land or road-passport data.
- OSM disagrees with ŘSD on several numbered roads around the city too (e.g. `647;655` where ŘSD has I/55, `647`
  where it has I/47); ŘSD is used.
- The department at the Ministry of Transport is not named – its notice board blocks automated access.
