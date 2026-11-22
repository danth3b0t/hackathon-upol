from datetime import date
from typing import Annotated, Literal, get_args

from fastapi import APIRouter, Depends, Header, Query, Request, Response
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import clock, models, presenters, rules
from .auth import AuthUser, Db, OptionalUser
from .errors import ApiError, responses
from .network import OWNER_LABELS, Network
from .schemas import (
    Closure,
    ClosureCounts,
    ClosureCreate,
    ClosureList,
    ClosureStatus,
    ClosureUpdate,
    Conflict,
    ConflictQuery,
    DecisionBody,
    EdgeOwners,
    NoteBody,
    Schedule,
    SegmentsBody,
    SegmentsDescription,
)

router = APIRouter(prefix="/api", tags=["closures"])


def get_network(request: Request) -> Network:
    return request.app.state.network


Net = Annotated[Network, Depends(get_network)]


def reviewer_orgs(db: Session) -> dict[str, models.Organization]:
    orgs = db.scalars(select(models.Organization).where(models.Organization.kind == "reviewer"))
    return {o.owner_category: o for o in orgs if o.owner_category}


def check_edges(network: Network, edges: list[str]) -> None:
    unknown = network.unknown(edges)
    if unknown:
        raise ApiError(422, "unknown_edges", "Některé úseky v mapě neexistují. Vyberte je znovu.", edges=unknown)
    if len(set(edges)) != len(edges):
        raise ApiError(422, "duplicate_edges", "Úsek je ve výběru vícekrát.")


def load(db: Session, closure_id: int, user: models.User | None) -> models.Closure:
    c = db.get(models.Closure, closure_id)
    if c is None or not rules.visible(user, c):
        raise ApiError(404, "not_found", "Uzavírka nebyla nalezena.")
    return c


def add_event(c: models.Closure, user: models.User, kind: str, role: str, note: str | None = None) -> None:
    c.events.append(
        models.ClosureEvent(
            at=clock.now(), kind=kind, actor_user_id=user.id, actor_org_id=user.org_id, actor_role=role, note=note
        )
    )


def out(c: models.Closure, user: models.User | None, network: Network, db: Session, history: bool = True) -> Closure:
    return presenters.closure(c, user, network, reviewer_orgs(db), with_history=history)


@router.get("/closures", name="list_closures")
def list_closures(
    db: Db,
    user: OptionalUser,
    network: Net,
    date_from: Annotated[date | None, Query(alias="from")] = None,
    date_to: Annotated[date | None, Query(alias="to")] = None,
    status: Annotated[
        list[str] | None, Query(description="repeat or comma-separate: draft, pending, approved, rejected, withdrawn")
    ] = None,
    mine: bool = False,
    review: Annotated[bool, Query(description="only closures assigned to my organisation as reviewer")] = False,
    reviewer: Annotated[Literal["me"] | None, Query(description="reviewer=me is the same as review=true")] = None,
) -> ClosureList:
    """Planner list. Default statuses: pending + approved, plus own drafts when signed in."""
    statuses = {s.strip() for part in status or [] for s in part.split(",") if s.strip()}
    if statuses - set(get_args(ClosureStatus)):
        raise ApiError(422, "validation_error", "Neplatný stav uzavírky ve filtru.")
    review = review or reviewer == "me"
    q = select(models.Closure)
    if date_from:
        q = q.where(models.Closure.date_to >= date_from)
    if date_to:
        q = q.where(models.Closure.date_from <= date_to)
    if mine:
        if user is None:
            raise ApiError(401, "unauthenticated", "Pro tuto akci se přihlaste.")
        q = q.where(models.Closure.applicant_org_id == user.org_id)
    if review:
        if user is None:
            raise ApiError(401, "unauthenticated", "Pro tuto akci se přihlaste.")
        q = q.where(models.Closure.reviewer_org_id == user.org_id)
    wanted = statuses or (
        {"draft", "pending", "approved", "rejected", "withdrawn"} if mine else {"pending", "approved", "draft"}
    )
    rows = [c for c in db.scalars(q.order_by(models.Closure.date_from, models.Closure.id)) if rules.visible(user, c)]
    counts = ClosureCounts()
    for c in rows:
        setattr(counts, c.status, getattr(counts, c.status) + 1)
    items = [out(c, user, network, db, history=False) for c in rows if c.status in wanted]
    return ClosureList(items=items, counts=counts)


@router.post("/closures", name="create_closure", status_code=201, responses=responses(401, 403, 422))
def create_closure(body: ClosureCreate, db: Db, user: AuthUser, network: Net) -> Closure:
    if user.org.kind != "applicant":
        raise ApiError(403, "forbidden", "Uzavírku může navrhnout jen žadatel.")
    check_edges(network, body.edges)
    now = clock.now()
    c = models.Closure(
        title=body.title.strip(),
        status="draft",
        applicant_org_id=user.org_id,
        contact_user_id=user.id,
        date_from=body.date_from,
        date_to=body.date_to,
        days=body.days,
        hour_from=body.hour_from,
        hour_to=body.hour_to,
        edges=body.edges,
        length_m=network.length(body.edges),
        net_sha256=network.sha256,
        created_at=now,
        updated_at=now,
    )
    add_event(c, user, "created", "applicant")
    db.add(c)
    db.commit()
    return out(c, user, network, db)


@router.get("/closures/{closure_id}", name="get_closure", responses=responses(404))
def get_closure(closure_id: int, db: Db, user: OptionalUser, network: Net) -> Closure:
    return out(load(db, closure_id, user), user, network, db)


def editable(db: Session, closure_id: int, user: models.User) -> models.Closure:
    c = load(db, closure_id, user)
    if not rules.is_owner(user, c):
        raise ApiError(403, "forbidden", "Uzavírku může upravit jen žadatel.")
    if c.status != "draft":
        raise ApiError(409, "not_draft", "Upravit lze jen rozpracovanou uzavírku.")
    return c


@router.patch("/closures/{closure_id}", name="update_closure", responses=responses(401, 403, 404, 409, 422))
def update_closure(
    closure_id: int,
    body: ClosureUpdate,
    db: Db,
    user: AuthUser,
    network: Net,
    if_match: Annotated[str | None, Header(description="revision, alternative to body.revision")] = None,
) -> Closure:
    c = editable(db, closure_id, user)
    revision = body.revision
    if revision is None and if_match is not None:
        tag = if_match.strip().removeprefix("W/").strip('"')
        if not tag.isdigit():
            raise ApiError(422, "validation_error", "Neplatná hlavička If-Match.")
        revision = int(tag)
    if revision is None:
        raise ApiError(428, "revision_required", "Chybí revize uzavírky (revision nebo If-Match).")
    if revision != c.revision:
        raise ApiError(409, "stale_revision", "Uzavírku mezitím upravil někdo jiný. Načtěte ji znovu.")
    changes = body.model_dump(exclude_unset=True, exclude={"revision"})
    if "edges" in changes:
        check_edges(network, changes["edges"])
    schedule = {k: changes.get(k, getattr(c, k)) for k in ("date_from", "date_to", "days", "hour_from", "hour_to")}
    try:
        checked = Schedule(**schedule)
    except ValidationError as e:
        raise ApiError(
            422, "validation_error", f"Neplatné údaje: {e.errors()[0]['msg'].removeprefix('Value error, ')}"
        ) from e
    for k, v in checked.model_dump().items():
        setattr(c, k, v)
    if "title" in changes and changes["title"] is not None:
        c.title = changes["title"].strip()
    if changes.get("edges") is not None:
        c.edges = changes["edges"]
        c.length_m = network.length(c.edges)
        c.net_sha256 = network.sha256
    c.revision += 1
    c.updated_at = clock.now()
    db.commit()
    return out(c, user, network, db)


@router.delete(
    "/closures/{closure_id}", name="delete_closure", status_code=204, responses=responses(401, 403, 404, 409)
)
def delete_closure(closure_id: int, db: Db, user: AuthUser) -> Response:
    db.delete(editable(db, closure_id, user))
    db.commit()
    return Response(status_code=204)


def next_ref_no(db: Session, year: int, prefix: str) -> str:
    seq = db.get(models.RefSequence, year)
    if seq is None:
        seq = models.RefSequence(year=year, last=0)
        db.add(seq)
    seq.last += 1
    return f"{prefix}-{year}/{seq.last:04d}"


@router.post("/closures/{closure_id}/submit", name="submit_closure", responses=responses(401, 403, 404, 409))
def submit_closure(closure_id: int, body: NoteBody, request: Request, db: Db, user: AuthUser, network: Net) -> Closure:
    c = editable(db, closure_id, user)
    if c.net_sha256 != network.sha256:
        raise ApiError(409, "network_changed", "Mapa se mezitím změnila. Vyberte úseky znovu.")
    reviewer = reviewer_orgs(db)[rules.reviewer_category(network, c.edges)]
    c.status = "pending"
    c.reviewer_org_id = reviewer.id
    c.ref_no = next_ref_no(db, clock.today().year, request.app.state.settings.ref_prefix)
    c.revision += 1
    c.updated_at = clock.now()
    add_event(c, user, "submitted", "applicant", body.note)
    db.commit()
    db.refresh(c)
    return out(c, user, network, db)


@router.post("/closures/{closure_id}/decision", name="decide_closure", responses=responses(401, 403, 404, 409, 422))
def decide_closure(closure_id: int, body: DecisionBody, db: Db, user: AuthUser, network: Net) -> Closure:
    c = load(db, closure_id, user)
    if c.decision is not None:
        raise ApiError(
            409,
            "already_decided",
            "Rozhodnutí už bylo zaznamenáno.",
            closure=out(c, user, network, db).model_dump(mode="json"),
        )
    if rules.is_reviewer(user, c):
        role = "reviewer"
        decided_on = body.decided_on or clock.today()
    elif rules.is_owner(user, c):
        role = "applicant"
        if not body.reference or not body.reference.strip():
            raise ApiError(422, "reference_required", "Vyplňte č. j. rozhodnutí.")
        if body.decided_on is None:
            raise ApiError(422, "decided_on_required", "Vyplňte datum rozhodnutí.")
        decided_on = body.decided_on
    else:
        raise ApiError(403, "forbidden", "Rozhodnutí může zaznamenat jen posuzovatel nebo žadatel.")
    if c.status != "pending":
        raise ApiError(409, "not_pending", "Rozhodnutí lze zaznamenat jen u uzavírky, která čeká na posouzení.")
    if decided_on > clock.today():
        raise ApiError(422, "decided_on_future", "Datum rozhodnutí nemůže být v budoucnosti.")
    now = clock.now()
    comment = (body.comment or "").strip() or None
    c.decision = models.Decision(
        result=body.result,
        decided_on=decided_on,
        reference=(body.reference or "").strip() or None,
        comment=comment,
        recorded_by_user_id=user.id,
        recorded_by_org_id=user.org_id,
        recorded_role=role,
        recorded_at=now,
    )
    c.status = body.result
    c.revision += 1
    c.updated_at = now
    add_event(c, user, "decided", role, comment)
    db.commit()
    db.refresh(c)
    return out(c, user, network, db)


@router.post("/closures/{closure_id}/withdraw", name="withdraw_closure", responses=responses(401, 403, 404, 409))
def withdraw_closure(closure_id: int, body: NoteBody, db: Db, user: AuthUser, network: Net) -> Closure:
    c = load(db, closure_id, user)
    if not rules.is_owner(user, c):
        raise ApiError(403, "forbidden", "Žádost může stáhnout jen žadatel.")
    if c.status not in rules.ACTIVE_STATUSES:
        raise ApiError(409, "not_withdrawable", "Stáhnout lze jen uzavírku, která čeká na posouzení nebo je schválená.")
    c.status = "withdrawn"
    c.revision += 1
    c.updated_at = clock.now()
    add_event(c, user, "withdrawn", "applicant", body.note)
    db.commit()
    return out(c, user, network, db)


# Segments and conflicts -------------------------------------------------------------------------------------------


@router.post("/segments/describe", name="describe_segments", tags=["segments"], responses=responses(422))
def describe_segments(body: SegmentsBody, db: Db, network: Net) -> SegmentsDescription:
    known = [e for e in body.edges if e in network.edges]
    return SegmentsDescription(
        length_m=network.length(known),
        owners=presenters.owner_shares(network, known),
        reviewer=presenters.org(reviewer_orgs(db)[rules.reviewer_category(network, known)]),
        multi_owner=rules.multi_owner(network, known),
        unknown_edges=network.unknown(body.edges),
        net_sha256=network.sha256,
    )


@router.get("/segments/owners", name="get_edge_owners", tags=["segments"])
def get_edge_owners(network: Net, response: Response) -> EdgeOwners:
    """Owner category per SUMO edge id (for the map's owner chip)."""
    response.headers["Cache-Control"] = "public, max-age=3600"
    return EdgeOwners(
        net_sha256=network.sha256,
        labels=OWNER_LABELS,
        edges={e.id: e.owner for e in network.edges.values()},
    )


def overlap(a: Schedule, b: models.Closure) -> tuple[int, date | None]:
    if a.hour_to <= b.hour_from or b.hour_to <= a.hour_from:
        return 0, None
    start, end = max(a.date_from, b.date_from), min(a.date_to, b.date_to)
    common = [d for d in rules.dates(start, end, a.days) if d.isoweekday() in b.days]
    return len(common), (common[0] if common else None)


@router.post("/conflicts", name="find_conflicts", tags=["closures"], responses=responses(422))
def find_conflicts(body: ConflictQuery, request: Request, db: Db, network: Net) -> list[Conflict]:
    """Pending and approved closures that overlap in time (dates ∩ days ∩ hours) and lie within the distance limit."""
    limit = request.app.state.settings.conflict_distance_m
    rows = db.scalars(
        select(models.Closure).where(
            models.Closure.status.in_(rules.ACTIVE_STATUSES),
            models.Closure.date_to >= body.date_from,
            models.Closure.date_from <= body.date_to,
        )
    )
    found = []
    for c in rows:
        if c.id == body.exclude_id:
            continue
        days, first = overlap(body, c)
        if not days or first is None:
            continue
        dist = network.distance_m(body.edges, c.edges)
        if dist is None or dist > limit:
            continue
        found.append(Conflict(closure=presenters.summary(c), distance_m=dist, overlap_days=days, first_overlap=first))
    return sorted(found, key=lambda x: (x.first_overlap, x.distance_m))
