# Spec – Olomouc closure coordination space (designer's view)

v0.2, 21 Nov 2026. Based on [research-coordination-global.md](research-coordination-global.md) (proofed),
[road-works-actors-olomouc.md](road-works-actors-olomouc.md), [closure-stats-olomouc-2023-2026.md](closure-stats-olomouc-2023-2026.md)
and the team's decisions below. ❓ = still open, see the end.

## 0. Decisions taken by the team (21 Nov)

| Topic | Decision |
|---|---|
| Users | **Every type of organisation gets its own separated workspace**: owners, city, kraj, authorities, transit, police, public |
| Unplanned works | **In scope.** Emergencies and short-notice works are entered too, not only planned ones |
| Legal status | **Applications and permits stay outside the app** (today's legal process). The app holds the closures – planned, applied, permitted, emergency – and **simulates their traffic effect**. It also produces **public information** |
| Ownership | **A project with the City of Olomouc, possibly with the kraj.** Not open source; the team is the supplier and partner |
| Demo (22 Nov) | **A cooperative space where several organisations plan their closures, plus a public page about the closures** |

## 1. Product in one sentence

A shared space where every organisation that digs or closes roads in Olomouc plans its closures next to the others. The
traffic model shows how closures behave **together**, and the public sees clear, up-to-date closure information. It sits
**between** the legal systems that exist and doesn't replace them:
- the kraj's digital technical map, which holds planned works from 3 Dec 2026;
- the JSDI national closure register, a publication duty already in force;
- the coming Cendis register.

**What we don't claim:** that simulation is new. Vienna, Hamburg and Plzeň model big works. **What we offer:** routine,
automatic checks of *every* closure – planned or emergency – against all the others, in one space shared by city, kraj,
state and utilities, at the scale of a mid-size city.

## 2. Separate workspaces

Each organisation logs into its own workspace and sees its own works first, then the shared picture with what it is
allowed to see (visibility in section 5).

| Workspace | Who | What they do there | Main screen |
|---|---|---|---|
| **Owner – roads** | City (odbor dopravy, TSMO), SSOK (kraj), ŘSD | Plan their programme (months to years), enter closures, see clashes, find works to bundle with | My works + timeline |
| **Owner – networks** | Moravská vodárenská, GasNet, ČEZ Distribuce, Veolia, telecoms, SŽ, private builders | Same, plus **report an emergency** in under a minute (a burst main tonight) | My works + "Report emergency" button |
| **Transit** | DPMO, KIDSOK | See which lines and stops each closure hits; flag combinations that leave no route (Aug 2025 case); attach their own rerouting plan | Lines-affected timeline |
| **Coordinator** | City (with a kraj co-chair ❓) | Clash inbox, monthly coordination meeting, decision log, season overview | Clash inbox |
| **Authority** | Magistrát odbor stavební (local + II/III roads), Krajský úřad (class I) | Read-only shared picture plus the **simulation note** for the closure they are deciding. They record the outcome *outside*, then mark the status here | Application view |
| **Police / emergency services** | Policie ČR DI, ambulance, fire brigade | Detour and access check; hospital (FNOL) and fire-station approaches | Access map |
| **Public** | Residents, businesses, nav apps | What is closed, when, why, the detour, and the bus changes | Public map (no login) |

## 3. The life of a closure

```
idea ──► planned ──► coordinated ──► applied* ──► permitted* ──► active ──► finished ──► evaluated
                                                   (* happens outside the app, mirrored here)
emergency ──────────────────────────────────────────────────────► active ──► finished ──► evaluated
```

- **Planned works** start as an idea with a flexible window ("sometime in summer 2027, 6 weeks") and get precise as
  they mature. Two horizons are needed: a **programme view** (1–3 years, rough windows) and an **application view**
  (weeks, exact dates and detour).
- **Unplanned works:**
  - *Emergency* – a burst main or a collapsed road. Entered after the fact in about 60 seconds: pin, segment, "closed
    now", expected end. It is simulated immediately and shows which *planned* closures should move.
  - *Short-notice* – small works up to 100 m, which are exempt from the DTM duty, and one-day events.
- **Statuses "applied" and "permitted"** are set by the owner or the authority as a mirror of the outside process. The
  app never issues anything.

## 4. Features

### 4.1 Demo for 22 Nov – "cooperative space + public info"

| # | Feature | What the jury sees |
|---|---|---|
| D1 | **Log in as different organisations** (role switcher: City, SSOK, ŘSD, Moravská vodárenská, DPMO, public) | The same data seen through separate workspaces |
| D2 | **Plan a closure:** click road segments on the map, pick the type (full, one direction, 1+1 lanes), dates, detour (drawn or proposed by the model) | Entering a closure in under a minute |
| D3 | **Shared timeline + map**, seeded with the real 2025–26 closures from our dataset | One picture nobody has today |
| D4 | **Simulation of all closures active on a chosen day:** extra delay as a range, roads that get overloaded, whose roads the detour uses | "Your detour runs on ŘSD's road – they must be asked" |
| D5 | **Clash warning** when a new closure's detour runs into another closure or both load the same corridor, with a **"together vs. staggered"** comparison | The core value, using the existing `optimizer.ts` |
| D6 | **Report emergency** – a burst main in Hynaisova (a real June 2026 case) dropped in live; the model shows the knock-on effect on planned works | Unplanned works handled |
| D7 | **Public page** – plain-Czech closure list and map, detour, bus changes, "why" text written by the owner | The public output |
| D8 | **Replay of August 2025:** Švýcarské nábřeží + Rooseveltova + Neředín tram closure → no replacement buses possible. Shown as the app would have flagged it in spring 2025 | The opening story of the pitch |

### 4.2 Pilot (with the city; kraj ❓)

- **Real accounts and roles.** Each organisation edits only its own works; others comment. Login ❓ (city SSO or
  eGovernment identity).
- **Imports instead of typing** (once-only):
  - planned works from the kraj's digital technical map (if legally accessible ❓ lawyer);
  - closures from the JSDI national register;
  - the Magistrát's notice-board orders;
  - the city closure map API.
- **Export:** the city closure map, a DATEX II feed, CSV for DPMO/KIDSOK, and later the Cendis register.
- **Coordination meeting mode:** an agenda generated from open clashes, decisions recorded live, minutes sent
  automatically.
- **Notifications:** "a new closure clashes with yours", "your window starts in 14 days", "an emergency affects your
  planned works".
- **Simulation note for the authority:** a one-page PDF attached to the outside decision file, with model version,
  inputs and range. Advisory; it serves the §24(4) check that the detour works for traffic ❓ lawyer.
- **Post-evaluation:** after each larger closure, compare predicted vs. measured detour traffic (Invipo, EnCLOD and
  ŘSD counts), shown openly to build trust.
- **Incentive ❓:** e.g. a public disruption table per organisation, or faster pre-consultation for works planned in
  time.

### 4.3 Later

- **Plug in to the Cendis register** once its API exists, as the local planning and simulation layer.
- **Waze for Cities / Mapy.com** feeds.
- **Other towns:** the other municipalities of the ORP and other EnCLOD cities.
- **Mobile site check** that signs and detours match the plan.

## 5. Who sees what

Planned works in the DTM are **non-public by law** (critical infrastructure, business secrets), so visibility must be
explicit:

| Information | Owner | Other organisations in the space | Authorities | Public |
|---|---|---|---|---|
| Rough programme (year, area) | ✏️ edit | 👁 see | 👁 | ✗ |
| Exact dates, segments, detour of a planned closure | ✏️ | 👁 ❓ | 👁 | ❓ from when |
| Permitted or active closure, detour, bus changes | ✏️ | 👁 | 👁 | 👁 |
| Emergency closure | ✏️ | 👁 | 👁 | 👁 at once |
| Simulation result for one closure / for combinations | 👁 | 👁 | 👁 | summary only ❓ |
| Clash discussion and decisions | 👁 if involved | 👁 if involved | 👁 | ✗ |
| Contact persons | ✏️ | role mailbox only | 👁 | ✗ |

## 6. Design principles

- **Everyone keeps their own house.** Separate workspaces, own data, own edit rights. The shared view is a common
  table, not a common pot.
- **Planned and unplanned are equals.** An emergency gets the fastest form in the app, because that's when coordination
  hurts most.
- **The model is a referee, not an oracle.** Show ranges and "better / worse than". The Velkomoravská backtest
  under-states diversion about 3.5×, so the model is used to rank and compare, and the UI says so. Static model: no
  queues or signals. Public transport is shown as affected lines, not delay minutes.
- **The app informs; the law decides.** Applications and permits stay in the official process. The app mirrors their
  status and never pretends to be the decision.
- **Type it once.** Import from DTM, JSDI and the notice board wherever possible; AI extraction only for legacy PDFs.
- **Public text in plain Czech.** Accessible to WCAG 2.1 AA – Czech public-sector apps must meet the accessibility act,
  zákon 99/2019 Sb. ❓ verify the exact standard. Mobile first on the public side, a large screen for the coordination
  meeting.

## 7. Non-functional

- **Audit log** of every change, status mirror and decision.
- **GDPR.** The legal basis is the public task. Use role mailboxes, not personal names; never republish notice-board
  PDFs after their display period.
- **AI Act.** Label AI-drafted text.
- **Hosting** in the EU, on city or kraj infrastructure or an EU cloud ❓. Proprietary code: city + kraj licence
  (team decision).
- **Simulation reproducibility.** Every run stores the model version, inputs and results, so a simulation note can be
  re-created on appeal.
- **Data rights.** The current model contains aggregates derived from Vodafone data. Clear the licence before the
  pilot.

## 8. Success metrics for a pilot

- **Main:** share of closures entered ≥ 8 weeks ahead with clashes resolved before the application ❓ threshold.
- Clashes found before vs. after start.
- Emergency closures entered within 2 hours.
- Organisations actively planning in the space (target: city, SSOK, DPMO, Moravská vodárenská in year 1).
- Predicted vs. measured detour traffic on 3 backcast closures.
- Public page visits and complaint calls during big closures.

## 9. Risks

| Risk | Mitigation |
|---|---|
| Organisations don't enter data (a third system next to DTM and the application) | Imports first; the emergency form is faster than a phone call; the coordination meeting only discusses what is in the space |
| Overlap with the Cendis register (approvals + collision checks in ~2 years) | Position as its local planning and simulation layer; same data model; talk to Cendis early |
| A wrong simulation gets blamed | Advisory label, ranges, backcasts shown, a human decides outside the app |
| Seen as "the city's tool" by the kraj | Kraj co-chair, separate kraj workspace with equal rights ❓ |
| Confidential planned works leak | Visibility matrix (section 5), role-based access, audit log |

## 10. Still open ❓

See the questions asked in the chat (official input, public timing, scope, incentive), plus the legal items in the
research doc ("Needs a lawyer").
