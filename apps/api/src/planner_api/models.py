from datetime import date, datetime

from sqlalchemy import JSON, DateTime, ForeignKey, String, TypeDecorator
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .clock import PRAGUE
from .db import Base


class PragueDateTime(TypeDecorator):
    """Stored as naive Europe/Prague local time (SQLite has no time zones), returned aware."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(PRAGUE).replace(tzinfo=None)
        return value

    def process_result_value(self, value, dialect):
        return value.replace(tzinfo=PRAGUE) if value is not None else None


class Organization(Base):
    __tablename__ = "organization"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str]
    short: Mapped[str]
    kind: Mapped[str]  # applicant | reviewer
    owner_category: Mapped[str | None]  # stat | kraj | mesto for reviewers


class User(Base):
    __tablename__ = "user"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    org_id: Mapped[str] = mapped_column(ForeignKey("organization.id"))
    name: Mapped[str]
    email: Mapped[str]
    phone: Mapped[str]
    demo_login: Mapped[bool] = mapped_column(default=False)
    org: Mapped[Organization] = relationship(lazy="joined")


class Closure(Base):
    __tablename__ = "closure"
    id: Mapped[int] = mapped_column(primary_key=True)
    ref_no: Mapped[str | None] = mapped_column(unique=True)
    title: Mapped[str]
    status: Mapped[str]  # draft | pending | approved | rejected | withdrawn
    applicant_org_id: Mapped[str] = mapped_column(ForeignKey("organization.id"))
    contact_user_id: Mapped[str] = mapped_column(ForeignKey("user.id"))
    reviewer_org_id: Mapped[str | None] = mapped_column(ForeignKey("organization.id"))
    date_from: Mapped[date]
    date_to: Mapped[date]
    days: Mapped[list[int]] = mapped_column(JSON)
    hour_from: Mapped[int]
    hour_to: Mapped[int]
    edges: Mapped[list[str]] = mapped_column(JSON)
    length_m: Mapped[float]
    net_sha256: Mapped[str]
    revision: Mapped[int] = mapped_column(default=1)
    created_at: Mapped[datetime] = mapped_column(PragueDateTime)
    updated_at: Mapped[datetime] = mapped_column(PragueDateTime)

    applicant_org: Mapped[Organization] = relationship(foreign_keys=[applicant_org_id], lazy="joined")
    reviewer_org: Mapped[Organization | None] = relationship(foreign_keys=[reviewer_org_id], lazy="joined")
    contact: Mapped[User] = relationship(lazy="joined")
    decision: Mapped["Decision | None"] = relationship(lazy="joined", cascade="all, delete-orphan")
    events: Mapped[list["ClosureEvent"]] = relationship(
        order_by="ClosureEvent.id", cascade="all, delete-orphan", lazy="selectin"
    )


class ClosureEvent(Base):
    """Append-only provenance log."""

    __tablename__ = "closure_event"
    id: Mapped[int] = mapped_column(primary_key=True)
    closure_id: Mapped[int] = mapped_column(ForeignKey("closure.id", ondelete="CASCADE"))
    at: Mapped[datetime] = mapped_column(PragueDateTime)
    kind: Mapped[str]  # created | submitted | decided | withdrawn
    actor_user_id: Mapped[str] = mapped_column(ForeignKey("user.id"))
    actor_org_id: Mapped[str] = mapped_column(ForeignKey("organization.id"))
    actor_role: Mapped[str]  # applicant | reviewer
    note: Mapped[str | None]
    actor_user: Mapped[User] = relationship(lazy="joined")
    actor_org: Mapped[Organization] = relationship(lazy="joined")


class Decision(Base):
    __tablename__ = "decision"
    closure_id: Mapped[int] = mapped_column(ForeignKey("closure.id", ondelete="CASCADE"), primary_key=True)
    result: Mapped[str]  # approved | rejected
    decided_on: Mapped[date]
    reference: Mapped[str | None]
    comment: Mapped[str | None]
    recorded_by_user_id: Mapped[str] = mapped_column(ForeignKey("user.id"))
    recorded_by_org_id: Mapped[str] = mapped_column(ForeignKey("organization.id"))
    recorded_role: Mapped[str]
    recorded_at: Mapped[datetime] = mapped_column(PragueDateTime)
    recorded_by_user: Mapped[User] = relationship(lazy="joined")
    recorded_by_org: Mapped[Organization] = relationship(lazy="joined")


class RefSequence(Base):
    __tablename__ = "ref_sequence"
    year: Mapped[int] = mapped_column(primary_key=True)
    last: Mapped[int]
