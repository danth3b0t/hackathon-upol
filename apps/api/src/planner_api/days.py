"""Day types and per-day simulation groups."""

import hashlib
import json
from dataclasses import dataclass, field
from datetime import date
from functools import lru_cache

import holidays

from . import models, rules

CACHE_NS = "planner-v1"


@lru_cache(maxsize=8)
def _cz(year: int) -> holidays.HolidayBase:
    return holidays.country_holidays("CZ", years=year, language="cs")


def holiday_name(d: date) -> str | None:
    return _cz(d.year).get(d)


def day_type(d: date) -> str:
    """weekday | saturday | sunday; Czech public holidays count as Sunday."""
    if holiday_name(d) or d.isoweekday() == 7:
        return "sunday"
    return "saturday" if d.isoweekday() == 6 else "weekday"


def canon(c: models.Closure) -> dict:
    return {"edges": sorted(c.edges), "window": [c.hour_from, c.hour_to]}


def run_key(dtype: str, subject: models.Closure | None, others: list[models.Closure]) -> str:
    payload = [CACHE_NS, dtype, canon(subject) if subject else None, sorted(json.dumps(canon(o), sort_keys=True) for o in others)]
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()[:16]


def run_spec(dtype: str, subject: models.Closure | None, others: list[models.Closure]) -> dict:
    """Simulation spec (see apps/sim/CONTRACT.md): all closures of the day, the subject flagged."""
    closures = [{"id": o.id, **canon(o), "subject": False} for o in sorted(others, key=lambda o: o.id)]
    if subject:
        closures.append({"id": subject.id, **canon(subject), "subject": True})
    return {"day_type": dtype, "closures": closures}


def in_force(all_closures: list[models.Closure], d: date, exclude_id: int | None = None) -> list[models.Closure]:
    """Approved closures active on date d (decision 22 Nov: pending ones are not simulated)."""
    return [c for c in all_closures if c.status == "approved" and c.id != exclude_id and rules.active_on(c, d)]


@dataclass
class Group:
    key: str
    day_type: str
    spec: dict
    dates: list[date] = field(default_factory=list)
    other_ids: list[int] = field(default_factory=list)


def groups_for(subject: models.Closure, all_closures: list[models.Closure], focus: date | None) -> list[Group]:
    """Dates in range ∩ day mask grouped by identical run key; the focus date's group first, then by date."""
    by_key: dict[str, Group] = {}
    for d in rules.dates(subject.date_from, subject.date_to, subject.days):
        others = in_force(all_closures, d, exclude_id=subject.id)
        dtype = day_type(d)
        key = run_key(dtype, subject, others)
        g = by_key.get(key)
        if g is None:
            g = by_key[key] = Group(key, dtype, run_spec(dtype, subject, others), other_ids=sorted(o.id for o in others))
        g.dates.append(d)
    groups = list(by_key.values())
    groups.sort(key=lambda g: (focus not in g.dates if focus else True, g.dates[0]))
    return groups
