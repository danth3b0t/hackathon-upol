"""ORM → API models, including the visibility and permission rules that shape a response."""

from . import clock, models, rules
from .network import OWNER_LABELS, Network
from .schemas import (
    Actor,
    Applicant,
    Closure,
    ClosureSummary,
    Contact,
    DecisionOut,
    HistoryEvent,
    Org,
    OwnerShare,
    Permissions,
    SessionUser,
)


def org(o: models.Organization) -> Org:
    return Org(id=o.id, name=o.name, short=o.short, kind=o.kind, owner_category=o.owner_category)  # type: ignore[arg-type]


def initials(name: str) -> str:
    return "".join(part[0] for part in name.split()[:2]).upper()


def session_user(u: models.User) -> SessionUser:
    return SessionUser(id=u.id, name=u.name, initials=initials(u.name), role=u.org.kind, org=org(u.org))  # type: ignore[arg-type]


def actor(role: str, o: models.Organization, u: models.User, viewer: models.User | None) -> Actor:
    return Actor(role=role, org=org(o), name=u.name if viewer else None)  # type: ignore[arg-type]


def owner_shares(network: Network, edges: list[str]) -> list[OwnerShare]:
    shares = network.owners(edges)
    return [OwnerShare(category=c, label=OWNER_LABELS[c], length_m=m) for c, m in shares.items()]  # type: ignore[arg-type]


def summary(c: models.Closure) -> ClosureSummary:
    return ClosureSummary(
        id=c.id,
        ref_no=c.ref_no,
        title=c.title,
        status=c.status,  # type: ignore[arg-type]
        date_from=c.date_from,
        date_to=c.date_to,
        days=c.days,
        hour_from=c.hour_from,
        hour_to=c.hour_to,
        applicant_org=org(c.applicant_org),
    )


def closure(
    c: models.Closure,
    viewer: models.User | None,
    network: Network,
    reviewers: dict[str, models.Organization],
    with_history: bool = True,
) -> Closure:
    reviewer = c.reviewer_org or reviewers.get(rules.reviewer_category(network, c.edges))
    d = c.decision
    return Closure(
        id=c.id,
        ref_no=c.ref_no,
        title=c.title,
        status=c.status,  # type: ignore[arg-type]
        time_label=rules.time_label(c, clock.today()),
        date_from=c.date_from,
        date_to=c.date_to,
        days=c.days,
        hour_from=c.hour_from,
        hour_to=c.hour_to,
        edges=c.edges,
        length_m=c.length_m,
        net_sha256=c.net_sha256,
        network_changed=c.net_sha256 != network.sha256,
        revision=c.revision,
        applicant=Applicant(
            org=org(c.applicant_org),
            contact=Contact(name=c.contact.name, email=c.contact.email, phone=c.contact.phone) if viewer else None,
            contact_locked=viewer is None,
        ),
        reviewer=org(reviewer) if reviewer else None,
        owners=owner_shares(network, c.edges),
        decision=DecisionOut(
            result=d.result,  # type: ignore[arg-type]
            decided_on=d.decided_on,
            reference=d.reference,
            comment=d.comment,
            recorded_by=actor(d.recorded_role, d.recorded_by_org, d.recorded_by_user, viewer),
            recorded_at=d.recorded_at,
        )
        if d
        else None,
        history=[
            HistoryEvent(
                at=e.at,
                kind=e.kind,  # type: ignore[arg-type]
                actor=actor(e.actor_role, e.actor_org, e.actor_user, viewer),
                note=e.note,
            )
            for e in c.events
        ]
        if with_history
        else [],
        can=Permissions(
            edit=rules.can_edit(viewer, c),
            delete=rules.can_edit(viewer, c),
            submit=rules.can_edit(viewer, c),
            withdraw=rules.can_withdraw(viewer, c),
            decide=rules.can_decide(viewer, c),
        ),
        created_at=c.created_at,
        updated_at=c.updated_at,
    )
