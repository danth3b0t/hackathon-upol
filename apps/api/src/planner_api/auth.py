from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import clock, presenters
from .db import get_db
from .errors import ApiError, responses
from .models import User
from .schemas import DemoUser, LoginBody, SessionInfo

router = APIRouter(prefix="/api", tags=["session"])
Db = Annotated[Session, Depends(get_db)]


def current_user(request: Request, db: Db) -> User | None:
    user_id = request.session.get("user_id")
    if not user_id:
        return None
    user = db.get(User, user_id)
    if user is None:
        request.session.clear()
    return user


OptionalUser = Annotated[User | None, Depends(current_user)]


def require_user(user: OptionalUser) -> User:
    if user is None:
        raise ApiError(401, "unauthenticated", "Pro tuto akci se přihlaste.")
    return user


AuthUser = Annotated[User, Depends(require_user)]


def require_demo_login(request: Request) -> None:
    if not request.app.state.settings.demo_login:
        raise ApiError(404, "demo_login_disabled", "Ukázkové přihlášení není zapnuté.")


@router.get("/session", name="get_session")
def get_session(request: Request, user: OptionalUser) -> SessionInfo:
    return SessionInfo(
        user=presenters.session_user(user) if user else None,
        today=clock.today(),
        demo_login=request.app.state.settings.demo_login,
    )


@router.get("/demo-users", name="list_demo_users", dependencies=[Depends(require_demo_login)], responses=responses(404))
def list_demo_users(db: Db) -> list[DemoUser]:
    users = db.scalars(select(User).where(User.demo_login).order_by(User.id)).all()
    return [DemoUser(id=u.id, name=u.name, role=u.org.kind, org=presenters.org(u.org)) for u in users]


@router.post("/session", name="login", dependencies=[Depends(require_demo_login)], responses=responses(404, 422))
def login(body: LoginBody, request: Request, db: Db) -> SessionInfo:
    user = db.get(User, body.user_id)
    if user is None or not user.demo_login:
        raise ApiError(422, "unknown_user", "Neznámý ukázkový účet.")
    request.session.clear()
    request.session["user_id"] = user.id
    return SessionInfo(user=presenters.session_user(user), today=clock.today(), demo_login=True)


@router.delete("/session", name="logout", status_code=204)
def logout(request: Request) -> Response:
    request.session.clear()
    return Response(status_code=204)
