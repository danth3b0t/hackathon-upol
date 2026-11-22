"""API models (snake_case JSON). Kept separate from the ORM models."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, model_validator

ClosureStatus = Literal["draft", "pending", "approved", "rejected", "withdrawn"]
TimeLabel = Literal["planned", "active", "ended"]
OwnerCategory = Literal["stat", "kraj", "mesto", "ucelova", "nezjisteno"]
Role = Literal["applicant", "reviewer"]
DayType = Literal["weekday", "saturday", "sunday"]
DecisionResult = Literal["approved", "rejected"]
EventKind = Literal["created", "submitted", "decided", "withdrawn"]
JobStatus = Literal["queued", "running", "done", "error", "cancelled"]
# unavailable = no base model for this day type yet (not an error; retried on the next request)
RunStatus = Literal["queued", "running", "done", "error", "cancelled", "missing", "unavailable"]


class ErrorBody(BaseModel):
    detail: str
    code: str


class Org(BaseModel):
    id: str
    name: str
    short: str
    kind: Role
    owner_category: OwnerCategory | None = None


class SessionUser(BaseModel):
    id: str
    name: str
    initials: str
    role: Role
    org: Org


class SessionInfo(BaseModel):
    user: SessionUser | None
    today: date
    demo_login: bool


class DemoUser(BaseModel):
    id: str
    name: str
    role: Role
    org: Org


class LoginBody(BaseModel):
    user_id: str


# Closures ---------------------------------------------------------------------------------------------------------


class Schedule(BaseModel):
    date_from: date
    date_to: date
    days: list[int] = Field(default=[1, 2, 3, 4, 5, 6, 7], description="ISO weekdays 1 = Po … 7 = Ne")
    hour_from: int = Field(ge=0, le=23)
    hour_to: int = Field(ge=1, le=24, description="0–24 = nepřetržitě")

    @model_validator(mode="after")
    def _check(self):
        if self.date_to < self.date_from:
            raise ValueError("Konec termínu je před jeho začátkem.")
        if not self.days or any(d < 1 or d > 7 for d in self.days) or len(set(self.days)) != len(self.days):
            raise ValueError("Dny v týdnu musí být neprázdný výběr z Po–Ne.")
        if self.hour_to <= self.hour_from:
            raise ValueError("Denní okno musí končit později, než začíná.")
        self.days = sorted(self.days)
        return self


class ClosureCreate(Schedule):
    title: str = Field(min_length=1, max_length=200)
    edges: list[str] = Field(min_length=1, max_length=500)


class ClosureUpdate(BaseModel):
    """Partial update of a draft. `revision` (or the If-Match header) must match the stored one."""

    revision: int | None = None
    title: str | None = Field(default=None, min_length=1, max_length=200)
    edges: list[str] | None = Field(default=None, min_length=1, max_length=500)
    date_from: date | None = None
    date_to: date | None = None
    days: list[int] | None = None
    hour_from: int | None = Field(default=None, ge=0, le=23)
    hour_to: int | None = Field(default=None, ge=1, le=24)


class Contact(BaseModel):
    name: str
    email: str
    phone: str


class Applicant(BaseModel):
    org: Org
    contact: Contact | None = Field(description="null for anonymous users")
    contact_locked: bool


class Actor(BaseModel):
    role: Role
    org: Org
    name: str | None = Field(description="null for anonymous users")


class DecisionOut(BaseModel):
    result: DecisionResult
    decided_on: date
    reference: str | None
    comment: str | None
    recorded_by: Actor
    recorded_at: datetime


class HistoryEvent(BaseModel):
    at: datetime
    kind: EventKind
    actor: Actor
    note: str | None


class OwnerShare(BaseModel):
    category: OwnerCategory
    label: str
    length_m: float


class Permissions(BaseModel):
    edit: bool
    delete: bool
    submit: bool
    withdraw: bool
    decide: bool


class Closure(BaseModel):
    id: int
    ref_no: str | None
    title: str
    status: ClosureStatus
    time_label: TimeLabel | None = Field(description="Plánovaná / Probíhá / Ukončená; approved only")
    date_from: date
    date_to: date
    days: list[int]
    hour_from: int
    hour_to: int
    edges: list[str]
    length_m: float
    net_sha256: str
    network_changed: bool
    revision: int
    applicant: Applicant
    reviewer: Org | None = Field(description="assigned at submit; for drafts the reviewer the edges would get")
    owners: list[OwnerShare]
    multi_owner: bool = Field(description="several owners with a reviewer; the reviewer falls back to the city")
    decision: DecisionOut | None
    history: list[HistoryEvent]
    can: Permissions
    created_at: datetime
    updated_at: datetime


class ClosureCounts(BaseModel):
    draft: int = 0
    pending: int = 0
    approved: int = 0
    rejected: int = 0
    withdrawn: int = 0


class ClosureList(BaseModel):
    items: list[Closure]
    counts: ClosureCounts


class NoteBody(BaseModel):
    note: str | None = Field(default=None, max_length=2000)


class DecisionBody(BaseModel):
    result: Literal["approved", "rejected"]
    decided_on: date | None = Field(default=None, description="required when the applicant records it; reviewer: today")
    reference: str | None = Field(default=None, max_length=100, description="č. j.; required for the applicant")
    comment: str | None = Field(default=None, max_length=2000)


# Segments / owners / conflicts ------------------------------------------------------------------------------------


class SegmentsBody(BaseModel):
    edges: list[str] = Field(min_length=1, max_length=500)


class SegmentsDescription(BaseModel):
    length_m: float
    owners: list[OwnerShare]
    reviewer: Org
    multi_owner: bool = Field(description="UI: 'Úseky patří více vlastníkům' (submit is not blocked)")
    unknown_edges: list[str]
    net_sha256: str


class EdgeOwners(BaseModel):
    net_sha256: str
    labels: dict[OwnerCategory, str]
    edges: dict[str, OwnerCategory]


class ConflictQuery(Schedule):
    edges: list[str] = Field(min_length=1, max_length=500)
    exclude_id: int | None = None


class ClosureSummary(BaseModel):
    id: int
    ref_no: str | None
    title: str
    status: ClosureStatus
    date_from: date
    date_to: date
    days: list[int]
    hour_from: int
    hour_to: int
    applicant_org: Org


class Conflict(BaseModel):
    closure: ClosureSummary
    distance_m: float
    overlap_days: int
    first_overlap: date


# Day state --------------------------------------------------------------------------------------------------------


class DayRunCreate(BaseModel):
    date: date


class DayState(BaseModel):
    date: date
    hour: int
    day_type: DayType
    holiday: str | None
    closures_in_force: list[ClosureSummary] = Field(description="approved closures active on this date (any hour)")
    closures_at_hour: list[int] = Field(description="ids of those whose daily window covers this hour")
    snapshot: Literal["base", "scenario"]
    run_key: str | None = Field(description="impact-run key of the scenario run; null for the base snapshot")
    run_status: RunStatus | None
    run_error: str | None = None
    result_url: str | None = None


# Impact jobs ------------------------------------------------------------------------------------------------------


class ImpactDay(BaseModel):
    date: date
    day_type: DayType
    holiday: str | None
    key: str
    other_closure_ids: list[int]
    status: RunStatus
    error: str | None
    result_url: str | None
    summary: "ImpactSummary | None"


class ImpactJobCreate(BaseModel):
    focus_date: date | None = None


class StreetChange(BaseModel):
    name: str
    d_flow: float = Field(description="mean Δ veh/h over the closure's window hours (cars only)")


class ImpactSummary(BaseModel):
    """Headline numbers of a run (modelový odhad, uncalibrated, cars only); full result at result_url."""

    calibrated: bool
    veh_hours_delta: float | None = Field(description="Zdržení navíc (voz·h); null for a day state")
    lost: int
    lost_veh_h: float
    depart_on_closed: int
    no_detour: int
    teleports_extra: int
    exposure_vehicles: float | None
    lost_trips: bool = Field(description="D-16: show the warning instead of the KPI")
    no_exposure: bool = Field(description="D-16b: no modelled traffic on the closed segments in the window")
    streets: list[StreetChange]


class ImpactGroup(BaseModel):
    key: str
    day_type: DayType
    dates: list[date]
    other_closure_ids: list[int]
    status: RunStatus
    stage: str | None
    progress: float
    cached: bool
    error: str | None
    result_url: str | None
    summary: ImpactSummary | None


class ImpactJob(BaseModel):
    id: str
    closure_id: int
    revision: int
    focus_date: date | None
    status: JobStatus
    progress: float
    elapsed_s: float
    groups_done: int
    groups_total: int
    error: str | None
    groups: list[ImpactGroup]


# Detour load (D-15 "nejvíce zatížená ulice +N voz/h") ---------------------------------------------------------------


class DetourLoadQuery(BaseModel):
    coords: list[tuple[float, float]] = Field(min_length=2, max_length=5000, description="detour.coords, [lon, lat]")
    hours: list[int] | None = Field(default=None, description="default: the closure's window hours")

    @model_validator(mode="after")
    def _check(self):
        if self.hours is not None and (not self.hours or any(h < 0 or h > 23 for h in self.hours)):
            raise ValueError("Hodiny musí být z rozsahu 0–23.")
        return self


class SnappedEdge(BaseModel):
    id: str
    name: str | None
    length_m: float


class BusiestStreet(BaseModel):
    name: str | None
    edge: str
    hour: int
    d_flow: float = Field(description="largest Δ veh/h on the route (cars only, modelový odhad)")


class DetourLoad(BaseModel):
    matched_share: float
    edges: list[SnappedEdge]
    busiest_street: BusiestStreet | None = Field(
        description="null when nothing increased or the route matched < 80 % (UI hides '+N voz/h')"
    )
