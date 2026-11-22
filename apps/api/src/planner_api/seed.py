"""Demo organisations, users and closures matching design.pen (fictional names, VZOR reference numbers)."""

from datetime import date, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import rules
from .clock import PRAGUE
from .models import Closure, ClosureEvent, Decision, Organization, RefSequence, User
from .network import Network

ORGS = [
    ("stavby-hana", "Stavby Haná s.r.o.", "Stavby Haná", "applicant", None),
    ("cesty-bystrice", "Cesty Bystřice s.r.o.", "Cesty Bystřice", "applicant", None),
    ("kabelove-site-morava", "Kabelové sítě Morava s.r.o.", "Kabelové sítě Morava", "applicant", None),
    ("mestska-udrzba", "Městská údržba Olomouc", "Městská údržba", "applicant", None),
    ("plyn-hanacko", "Plyn Hanácko s.r.o.", "Plyn Hanácko", "applicant", None),
    ("kanalizace-hodolany", "Kanalizace Hodolany s.r.o.", "Kanalizace Hodolany", "applicant", None),
    ("mesto-olomouc", "Statutární město Olomouc", "Město Olomouc", "reviewer", "mesto"),
    ("ssok", "Správa silnic Olomouckého kraje", "SSOK", "reviewer", "kraj"),
    ("rsd", "Ředitelství silnic a dálnic", "ŘSD", "reviewer", "stat"),
]

# (id, org, name, email, phone, demo login)
USERS = [
    ("jana-dvorakova", "stavby-hana", "Jana Dvořáková", "jana.dvorakova@stavbyhana.example", "+420 585 000 142", True),
    ("petr-novak", "mesto-olomouc", "Petr Novák", "petr.novak@olomouc.example", "+420 585 000 201", True),
    ("lucie-horakova", "ssok", "Lucie Horáková", "lucie.horakova@ssok.example", "+420 585 000 301", True),
    ("tomas-kriz", "rsd", "Tomáš Kříž", "tomas.kriz@rsd.example", "+420 585 000 401", True),
    ("martin-cerny", "cesty-bystrice", "Martin Černý", "martin.cerny@cestybystrice.example", "+420 585 000 511", False),
    ("eva-markova", "kabelove-site-morava", "Eva Marková", "eva.markova@ksmorava.example", "+420 585 000 188", False),
    ("karel-svoboda", "mestska-udrzba", "Karel Svoboda", "karel.svoboda@udrzba.example", "+420 585 000 156", False),
    ("pavla-kralova", "plyn-hanacko", "Pavla Králová", "pavla.kralova@plynhanacko.example", "+420 585 000 161", False),
    (
        "ondrej-blaha",
        "kanalizace-hodolany",
        "Ondřej Bláha",
        "ondrej.blaha@kanalizacehodolany.example",
        "+420 585 000 163",
        False,
    ),
]

ALL_DAYS = [1, 2, 3, 4, 5, 6, 7]
WORKDAYS = [1, 2, 3, 4, 5]

# Edges picked from network.geojson by street name; owners come from the closure-authority CSV. The three approved
# background closures are sim-engine's final seeds (apps/sim/DEMO-CANDIDATES.md, CACHE_VERSION 6): shorter sections
# and daytime windows so the weekday day states don't gridlock.
CLOSURES: list[dict[str, Any]] = [
    {
        "title": "Oprava povrchu vozovky – Holická",
        "contact": "martin-cerny",
        "edges": ["10795084", "243042028"],
        "date_from": date(2027, 4, 19),
        "date_to": date(2027, 5, 7),
        "days": ALL_DAYS,
        "hours": (7, 18),
        "ref_no": "VZOR-2027/0121",
        "created": datetime(2027, 3, 15, 9, 10),
        "submitted": datetime(2027, 3, 16, 8, 30),
        "decision": ("approved", "reviewer", "lucie-horakova", date(2027, 4, 8), "KSUS/OL/0412/2027", None),
    },
    {
        "title": "Výměna kabelového vedení – Velkomoravská",
        "contact": "eva-markova",
        "edges": ["4258713#2"],
        "date_from": date(2027, 5, 10),
        "date_to": date(2027, 6, 2),
        "days": ALL_DAYS,
        "hours": (7, 18),
        "ref_no": "VZOR-2027/0188",
        "created": datetime(2027, 3, 29, 13, 0),
        "submitted": datetime(2027, 3, 30, 10, 15),
        "decision": ("approved", "reviewer", "tomas-kriz", date(2027, 4, 9), None, None),
    },
    {
        "title": "Oprava chodníku a obrubníků – Palackého",
        "contact": "karel-svoboda",
        "edges": ["1417870030", "1417870032"],
        "date_from": date(2027, 6, 14),
        "date_to": date(2027, 6, 30),
        "days": WORKDAYS,
        "hours": (9, 15),
        "ref_no": "VZOR-2027/0156",
        "created": datetime(2027, 3, 20, 11, 0),
        "submitted": datetime(2027, 3, 21, 9, 0),
        "decision": (
            "approved",
            "applicant",
            "karel-svoboda",
            date(2027, 4, 6),
            "MMOL/OD/0790/2027",
            "Rozhodnutí doručeno datovou schránkou.",
        ),
    },
    {
        "title": "Rekonstrukce plynovodu – Jeremenkova",
        "contact": "pavla-kralova",
        "edges": ["1328221160", "-1328221160", "1581273136#1", "-1581273136#1"],
        "date_from": date(2027, 7, 1),
        "date_to": date(2027, 8, 15),
        "days": WORKDAYS,
        "hours": (7, 17),
        "ref_no": "VZOR-2027/0161",
        "created": datetime(2027, 4, 5, 10, 0),
        "submitted": datetime(2027, 4, 6, 14, 20),
        "decision": None,
    },
    {
        # D-13: pending, overlaps the demo draft on Po–Pá 10.–21. 5., about 330 m away (sim candidate row 4 edges).
        "title": "Oprava kanalizace – Jeremenkova",
        "contact": "ondrej-blaha",
        "edges": ["-1328221160", "-1581273136#1", "1328221160", "1581273136#1"],
        "date_from": date(2027, 5, 10),
        "date_to": date(2027, 5, 21),
        "days": WORKDAYS,
        "hours": (7, 18),
        "ref_no": "VZOR-2027/0139",
        "created": datetime(2027, 4, 1, 9, 30),
        "submitted": datetime(2027, 4, 2, 11, 0),
        "decision": None,
    },
    {
        # Demo draft (apps/sim/DEMO-CANDIDATES.md row 3: +65 voz·h on a weekday, no D-16 warning).
        "title": "Oprava vodovodu – Hodolanská",
        "contact": "jana-dvorakova",
        "edges": ["1036680350", "1036680351", "1036596968#0", "1036596968#1"],
        "date_from": date(2027, 5, 3),
        "date_to": date(2027, 5, 28),
        "days": ALL_DAYS,
        "hours": (7, 18),
        "ref_no": None,
        "created": datetime(2027, 4, 2, 15, 40),
        "submitted": None,
        "decision": None,
    },
]

# Next submitted closure gets VZOR-2027/0142, as in the design.
REF_SEQUENCE = {2027: 141}


def _at(dt: datetime) -> datetime:
    return dt.replace(tzinfo=PRAGUE)


def seed(db: Session, network: Network) -> None:
    if db.scalar(select(Organization).limit(1)) is not None:
        return
    for oid, name, short, kind, category in ORGS:
        db.add(Organization(id=oid, name=name, short=short, kind=kind, owner_category=category))
    for uid, org_id, name, email, phone, demo in USERS:
        db.add(User(id=uid, org_id=org_id, name=name, email=email, phone=phone, demo_login=demo))
    db.flush()
    users = {u.id: u for u in db.scalars(select(User))}
    reviewers = {category: oid for oid, _n, _s, kind, category in ORGS if kind == "reviewer" and category}
    for spec in CLOSURES:
        contact = users[spec["contact"]]
        assert not network.unknown(spec["edges"]) and not rules.multi_owner(network, spec["edges"]), spec["title"]
        decision = spec["decision"]
        status = "draft" if spec["submitted"] is None else (decision[0] if decision else "pending")
        c = Closure(
            ref_no=spec["ref_no"],
            title=spec["title"],
            status=status,
            applicant_org_id=contact.org_id,
            contact_user_id=contact.id,
            reviewer_org_id=reviewers[rules.reviewer_category(network, spec["edges"])] if spec["submitted"] else None,
            date_from=spec["date_from"],
            date_to=spec["date_to"],
            days=spec["days"],
            hour_from=spec["hours"][0],
            hour_to=spec["hours"][1],
            edges=spec["edges"],
            length_m=network.length(spec["edges"]),
            net_sha256=network.sha256,
            created_at=_at(spec["created"]),
            updated_at=_at(spec["submitted"] or spec["created"]),
        )
        c.events.append(
            ClosureEvent(
                at=_at(spec["created"]),
                kind="created",
                actor_user_id=contact.id,
                actor_org_id=contact.org_id,
                actor_role="applicant",
                note=None,
            )
        )
        if spec["submitted"]:
            c.events.append(
                ClosureEvent(
                    at=_at(spec["submitted"]),
                    kind="submitted",
                    actor_user_id=contact.id,
                    actor_org_id=contact.org_id,
                    actor_role="applicant",
                    note="Podklady zaslány datovou schránkou.",
                )
            )
        if decision:
            result, role, user_id, decided_on, reference, comment = decision
            recorder = users[user_id]
            recorded_at = _at(datetime.combine(decided_on, datetime.min.time()).replace(hour=10))
            c.decision = Decision(
                result=result,
                decided_on=decided_on,
                reference=reference,
                comment=comment,
                recorded_by_user_id=recorder.id,
                recorded_by_org_id=recorder.org_id,
                recorded_role=role,
                recorded_at=recorded_at,
            )
            c.events.append(
                ClosureEvent(
                    at=recorded_at,
                    kind="decided",
                    actor_user_id=recorder.id,
                    actor_org_id=recorder.org_id,
                    actor_role=role,
                    note=comment,
                )
            )
        db.add(c)
    for year, last in REF_SEQUENCE.items():
        db.add(RefSequence(year=year, last=last))
    db.commit()
