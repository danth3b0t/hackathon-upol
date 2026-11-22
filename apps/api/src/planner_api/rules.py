"""Closure lifecycle and permission rules (server-side, never trusted from the client)."""

from datetime import date, timedelta

from . import models
from .network import Network
from .schemas import OwnerCategory, TimeLabel

ACTIVE_STATUSES = ("pending", "approved")


def is_owner(user: models.User | None, c: models.Closure) -> bool:
    return user is not None and user.org_id == c.applicant_org_id


def is_reviewer(user: models.User | None, c: models.Closure) -> bool:
    return user is not None and user.org.kind == "reviewer" and c.reviewer_org_id == user.org_id


def visible(user: models.User | None, c: models.Closure) -> bool:
    return c.status != "draft" or is_owner(user, c)


def can_edit(user: models.User | None, c: models.Closure) -> bool:
    return c.status == "draft" and is_owner(user, c)


def can_withdraw(user: models.User | None, c: models.Closure) -> bool:
    return c.status in ACTIVE_STATUSES and is_owner(user, c)


def can_decide(user: models.User | None, c: models.Closure) -> bool:
    return c.status == "pending" and (is_owner(user, c) or is_reviewer(user, c))


# Owner categories that have a reviewer organisation (Město → Statutární město Olomouc, Kraj → SSOK, Stát → ŘSD).
REVIEWING_OWNERS: tuple[OwnerCategory, ...] = ("mesto", "kraj", "stat")
FALLBACK_REVIEWER: OwnerCategory = "mesto"


def multi_owner(network: Network, edges: list[str]) -> bool:
    """The segments belong to more than one owner that has a reviewer ("Úseky patří více vlastníkům")."""
    return len(set(network.owners(edges)) & set(REVIEWING_OWNERS)) > 1


def reviewer_category(network: Network, edges: list[str]) -> OwnerCategory:
    """Owner category whose organisation reviews a closure on these edges.

    One known owner → its reviewer. Segments with no reviewing owner (Vlastník nezjištěn, Účelová · jiný vlastník)
    are ignored when a known owner exists; none known → the city. Several known owners: HOLD (user decision pending)
    → the city, flagged by `multi_owner`; submit is not blocked.
    """
    known = set(network.owners(edges)) & set(REVIEWING_OWNERS)
    if len(known) == 1:
        return known.pop()
    return FALLBACK_REVIEWER


def time_label(c: models.Closure, today: date) -> TimeLabel | None:
    if c.status != "approved":
        return None
    if today < c.date_from:
        return "planned"
    return "active" if today <= c.date_to else "ended"


def dates(c_from: date, c_to: date, days: list[int]):
    d = c_from
    while d <= c_to:
        if d.isoweekday() in days:
            yield d
        d += timedelta(days=1)


def active_on(c: models.Closure, d: date) -> bool:
    return c.date_from <= d <= c.date_to and d.isoweekday() in c.days
