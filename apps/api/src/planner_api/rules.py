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


def reviewer_category(network: Network, edges: list[str]) -> OwnerCategory:
    """Owner category whose organisation reviews a closure on these edges.

    HOLD (user decision pending): no routing or blocking by road owner yet. Every closure goes to the city
    (Magistrát is the permit office for local roads). Owner per segment stays data only (`Network.owners`).
    This is the single place to add owner-based routing and the multi-owner submit block later.
    """
    return "mesto"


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
