# Who causes road closures in Olomouc, and who permits them (2023 – Nov 2026)

Built on 21 Nov 2026. Event list with a source link per row: [closures-olomouc-2023-2026.csv](closures-olomouc-2023-2026.csv).
Background on the actors: [road-works-actors-olomouc.md](road-works-actors-olomouc.md).

## Method

1. Crawled every news article on olomouc.eu (Aktuality) from 1 Jan 2023 to 20 Nov 2026: **1,463 articles**.
2. Kept the ones about closures, roadworks, tram closures or diversions, read them, and merged articles about the same
   works into one event: **136 articles → 95 distinct closure events**.
3. **Causer** = the organisation the article names as doing or paying for the works. **Co-causer** = a second owner
   working in the same closure.
4. **Permit authority**: named in the article for 3 events. For the rest it is inferred from the road class (law and
   portal.gov.cz, see [road-closures-who-decides.md](road-closures-who-decides.md)):
   - ŘSD on class I → Krajský úřad
   - ŘSD on the D35 motorway → Ministerstvo dopravy
   - local and class II/III roads → Magistrát (odbor stavební)
   - accidents, floods and burst mains → emergency closure without a prior permit

## 1. Who causes closures (events per year)

| | 2023 | 2024 | 2025 | 2026* | **Total** |
|---|---:|---:|---:|---:|---:|
| City of Olomouc (odbor dopravy / investic, TSMO) | 12 | 12 | 19 | 12 | **55** |
| ŘSD (state: I/35, I/46, D35) | 4 | 5 | 2 | · | **11** |
| Správa železnic (level crossings) | 2 | · | 3 | 1 | **6** |
| Water / sewer (city-owned network, Moravská vodárenská) | 1 | 2 | 1 | 2 | **6** |
| DPMO (tram track) | 1 | 2 | 2 | 1 | **6** |
| Event organisers | 1 | 1 | 2 | 1 | **5** |
| Accident / flood | 1 | 1 | 1 | · | **3** |
| Heat (Veolia) | 2 | · | · | · | **2** |
| Not stated | 1 | · | · | · | **1** |
| **All events** | **25** | **23** | **30** | **17** | **95** |

\* 2026 runs to 20 Nov.

12 events (13 %) involve **two or more owners in the same closure**. Examples:
- ŘSD + city: I/35 Pražská 2023, I/46 2024, Schweitzerova × Velkomoravská 2024
- SŽ + SSOK + DPMO: Litovelská junction 2025
- city + gas: Polská 2025
- Veolia + city: Šlechtitelů 2023
- city + fibre: Ostružnická 2026

**SSOK (the kraj's road agency) shows up only as a co-causer.** Its own resurfacing in Olomouc isn't reported on the
city website.

## 2. Who permits them

| | 2023 | 2024 | 2025 | 2026 | **Total** |
|---|---:|---:|---:|---:|---:|
| Magistrát města Olomouce, odbor stavební | 18 | 16 | 26 | 15 | **75** |
| Krajský úřad Olomouckého kraje | 3 | 6 | 3 | · | **12** |
| Emergency – no prior permit | 2 | 1 | 1 | 1 | **5** |
| Ministerstvo dopravy (D35) | 2 | 2 | · | · | **4** |
| Unclear (Pražská after the bypass opened) | · | · | · | 1 | **1** |

Two events needed **both** offices, so the column adds up to 97:
- I/46 2024: the Krajský úřad set the detour, the Magistrát signed the adjacent streets
- Schweitzerova 2024: "the extent of the closures on Velkomoravská is approved by the Krajský úřad"

## 3. Causer × permit authority

| Causer ↓ / permits → | Krajský úřad | Magistrát | Min. dopravy | Emergency | Unclear |
|---|---:|---:|---:|---:|---:|
| City of Olomouc | **5** | 50 | · | · | 1 |
| ŘSD | 7 | 1 | 4 | · | · |
| Správa železnic | · | 6 | · | · | · |
| Water / sewer | · | 5 | · | 1 | · |
| DPMO | · | 5 | · | 1 | · |
| Event organisers | · | 5 | · | · | · |
| Accident / flood | · | · | · | 3 | · |
| Heat (Veolia) | · | 2 | · | · | · |
| Not stated | · | 1 | · | · | · |

**Takeaway:** the dependency runs both ways.
- **The city needs the kraj's office.** 5 of its own projects touched class I roads: a Velkomoravská junction, the
  Pionýrská temporary crossing, the Pražská footbridge, the Chválkovice crossing, the Velkomoravská railing.
- **State works need the city.** 7 ŘSD closures sent detours onto city streets, and the Magistrát has to sign those
  streets.

## 4. Evidence of the coordination problem (quotes from the same articles)

| Date | What happened | Source |
|---|---|---|
| Aug 2025 | **Clash.** DPMO could not run replacement buses "because the Švýcarské nábřeží closure coincided with the Rooseveltova closure and the tram closure to Neředín" – three owners (SŽ/DPMO, city, SŽ) at once | [30236](https://www.olomouc.eu/aktualni-informace/aktuality/30236) |
| Aug 2025 | **Unknown networks.** The SŽ contractor at Litovelská hit "undocumented utilities, e.g. a sewer of an unknown administrator"; the tram closure was extended | [30279](https://www.olomouc.eu/aktualni-informace/aktuality/30279) |
| Jul 2024 | **The Krajský úřad stepped in** on a city project: it ordered Velkomoravská narrowed to one lane at the temporary crossing | [29266](https://www.olomouc.eu/aktualni-informace/aktuality/29266) |
| Aug 2023 | **Split competence.** "The city only approves the closure here. The building permit is up to the Krajský úřad" | [28490](https://www.olomouc.eu/aktualni-informace/aktuality/28490) |
| 2023, 2024 | **Piggy-backing works well when it happens.** The city demolished the Pražská footbridge inside ŘSD's I/35 closure, and did its own repairs inside ŘSD's I/46 closure | [28641](https://www.olomouc.eu/aktualni-informace/aktuality/28641), [29354](https://www.olomouc.eu/aktualni-informace/aktuality/29354) |
| Apr 2023, Jun 2026 | **Coordination done by hand.** Station roads were timed after the ŘSD and Veolia works; the Pražská × Erenburgova signals were "deliberately timed" with a private investor | [28214](https://www.olomouc.eu/aktualni-informace/aktuality/28214), [31072](https://www.olomouc.eu/aktualni-informace/aktuality/31072) |
| Mar 2025 | **Works without a permit.** A developer (GEMO) cut a site access into a freshly rebuilt city road "without prior discussion with the city" | [29860](https://www.olomouc.eu/aktualni-informace/aktuality/29860) |

## 5. Reality check: the news covers only the big ones

On 21 Nov 2026 the Magistrát's notice board (category *Dopravní značení*) showed **14 temporary traffic orders issued in
3 weeks** (30 Oct – 19 Nov). All came from the same desk: odbor stavební, oddělení dopravních a technických staveb.
None of them got a news article. By cause:

| Cause (from the order's title) | Orders |
|---|---:|
| Building sites – cranes, containers, roofs (V Kotlině, Na Vozovce, Blažejské nám., Koželužská museum) | 4 |
| City building project (kindergarten Chelčického, two orders) | 2 |
| Utilities – water + sewer (MK p.č. 1319/1), ČEZ low-voltage cable (Bryksova) | 2 |
| Events (Christmas markets, Lutín tree lighting) | 2 |
| Roads in other villages of the ORP (Hněvotín, Štěpánov) | 2 |
| Unclear (Rybniční – Nedvězí, Pražská gantry) | 2 |

That's about 20 orders a month in a quiet November, against about 2 closure events a month in the news. **The
press-based count captures the big closures, not the volume.** Utility and private works are the hidden majority.
The Magistrát also signs orders for the villages around Olomouc (Lutín, Hněvotín, Štěpánov) because it acts as the
ORP office. The notice board keeps no archive, so this can't be extended back to 2023.

## Limitations

- **Source bias.** This is the city's own press, so city works are over-represented and SSOK, utility and private
  works are under-represented. Treat the shares as "closures big enough to make the news".
- **Permits are mostly inferred** from the road class. Only 3 events name the authority. A few road classes are
  marked ⚠ in the CSV.
- **Judgement calls.** Merging articles into events was done by hand. Long works are counted once, in the year they
  started.

## Getting the real numbers

1. **The city's closure map API** – `https://api-cmsol1.olomouc.eu/mapa/dopravni-uzavirky?zdroj=gis&odKdy=YYYY-MM-DD`
   feeds the map on olomouc.eu/portal/dopravni-aktuality. Whether it returns history is untested: my request was
   blocked by this session's permission rules. If it does, it is the best source.
2. **Ask the mentor** for an export from the road authority's records. Its case numbers look like
   `SMOL/…/OS/DTSU/…`, so applicant, street and dates should be countable.
3. **Information request** under zákon 106/1999: closure decisions and temporary traffic orders for 2023–2026,
   counted by applicant. The odbor stavební already answers such requests (see the
   [2024 example](https://olomouc.eu/administrace/repository/gallery/articles/29_/29695/20241231-os-zadost-odpoved.cs.pdf)).
   Answer within 15 days.
4. **The Krajský úřad's notice board** for the class I decisions.
