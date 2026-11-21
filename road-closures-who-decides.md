# Road closures in Olomouc – who owns, who permits

Note for the coordination use case (`traffic-usecases.md` A1). Checked 21 Nov 2026. Full actor list (utilities, DPMO,
SŽ, Povodí Moravy …) and relations: [road-works-actors-olomouc.md](road-works-actors-olomouc.md).

## Two separate roles

- **Owner / administrator** – plans and pays for the works, applies for the closure.
- **Road administrative authority (silniční správní úřad)** – decides on the closure and the detour (zákon 13/1997 Sb. §24)
  and sets the temporary traffic signs.

The same institution can wear both hats, in different roles.

| Road class | Owner (does the works) | Permits closure + detour | Olomouc example |
|---|---|---|---|
| Motorway (D) | ŘSD (state) | Ministerstvo dopravy | D35 |
| Class I | ŘSD (state) | Krajský úřad Olomouckého kraje, odbor dopravy a silničního hospodářství | Velkomoravská (I/35), Chválkovická (I/46) |
| Class II / III | Olomoucký kraj (road agency SSOK) | Magistrát města Olomouce, odbor stavební (as ORP office) | 17. listopadu (per mentor ⚠) |
| Local roads | City of Olomouc (odbor dopravy acts as owner) | Magistrát města Olomouce, odbor stavební | most city streets |

Authority per road class: [portal.gov.cz – Povolení uzavírky a nařízení objížďky](https://portal.gov.cz/sluzby-vs/povoleni-uzavirky-pozemni-komunikace-a-narizeni-objizdky-S67984).
Odbor stavební calls itself the "silniční správní úřad" in a
[2024 letter](https://olomouc.eu/administrace/repository/gallery/articles/29_/29695/20241231-os-zadost-odpoved.cs.pdf).
⚠ = not verified against a source.

## Who else must be consulted

Per [portal.gov.cz](https://portal.gov.cz/sluzby-vs/povoleni-uzavirky-pozemni-komunikace-a-narizeni-objizdky-S67984):
the owner / administrator of the closed road, **the owner / administrator of every road the detour uses**, the
municipality whose built-up area the closure or detour touches, the Police, and the transport authority (dopravní úřad)
if public transport is affected.

## Why coordination breaks

- Each closure is a separate administrative proceeding. Neither office sees the other's applications.
- Three owners (city, SSOK, ŘSD) plan works independently, but detours land on each other's roads.
- Real cases:
  - **Aug 2024** – ŘSD resurfaces Velkomoravská (~40,000 cars/day). The detour runs through the city centre, buses are
    up to ~30 min late and an ambulance gets stuck. [ČT24](https://ct24.ceskatelevize.cz/clanek/regiony/prutah-olomouci-zavrely-opravy-v-centru-se-to-stosuje-352178)
  - **Nov–Dec 2025** – ŘSD bridge-joint repair, one lane each way on I/35. [olomouc.eu](https://www.olomouc.eu/aktualni-informace/aktuality/30498)
  - **2024** – ŘSD repairs I/46 (Pavlovická, Chválkovická, Šternberská). The Krajský úřad sets the detour via Bystrovany
    and Droždín. [olomouc.eu FAQ](https://www.olomouc.eu/aktualni-informace/aktuality/29444)
  - **Šternberk, I/46** – the town council refuses to agree with a full closure and detour while the Krajský úřad is
    running the proceedings. [Seznam Zprávy](https://www.seznamzpravy.cz/clanek/sternberk-nesouhlasi-s-uzavirkou-a-objizdnou-trasou-silnice-i-46-156140)
  - Mentor (city side), hackathon 20 Nov 2026: city and kraj have repeatedly struggled to agree on coordinating closures
    (`3.txt`).
- A national register of traffic restrictions exists only as a prototype, expected "within two years".
  [Ekonomický deník](https://ekonomickydenik.cz/centralni-registr-dopravnich-omezeni/)

## Open questions for the mentor

1. Who owns 17. listopadu, and which office permits its closures?
2. How are clashes between owners found today – a meeting, email, the police opinion, or not at all?
3. Is there an annual coordination of planned works between the city, SSOK and ŘSD?

## Sources

- Zákon č. 13/1997 Sb., o pozemních komunikacích: [zakonyprolidi.cz](https://www.zakonyprolidi.cz/cs/1997-13)
- [ŘSD opraví most ve Velkomoravské – olomouc.eu, 31 Oct 2025](https://www.olomouc.eu/aktualni-informace/aktuality/30498)
- [Průtah Olomoucí zavřely opravy, v centru se to „štosuje“ – ČT24](https://ct24.ceskatelevize.cz/clanek/regiony/prutah-olomouci-zavrely-opravy-v-centru-se-to-stosuje-352178)
- [Nejčastější dotazy k dopravnímu omezení během opravy Chválkovické – olomouc.eu](https://www.olomouc.eu/aktualni-informace/aktuality/29444)
- [Šternberk nesouhlasí s uzavírkou a objízdnou trasou silnice I/46 – Seznam Zprávy](https://www.seznamzpravy.cz/clanek/sternberk-nesouhlasi-s-uzavirkou-a-objizdnou-trasou-silnice-i-46-156140)
- [Centrální registr dopravních omezení – Ekonomický deník](https://ekonomickydenik.cz/centralni-registr-dopravnich-omezeni/)
