from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .schemas import ErrorBody


class ApiError(Exception):
    """Error with a Czech message for the user and a stable machine code."""

    def __init__(self, status: int, code: str, detail: str, **extra):
        self.status, self.code, self.detail, self.extra = status, code, detail, extra


def responses(*codes: int) -> dict[int | str, dict]:
    return {c: {"model": ErrorBody} for c in codes}


def install(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(_req: Request, exc: ApiError):
        return JSONResponse({"detail": exc.detail, "code": exc.code, **exc.extra}, status_code=exc.status)

    @app.exception_handler(RequestValidationError)
    async def _validation(_req: Request, exc: RequestValidationError):
        errors = [{"loc": list(e["loc"]), "msg": e["msg"]} for e in exc.errors()]
        first = str(errors[0]["msg"]).removeprefix("Value error, ") if errors else ""
        return JSONResponse(
            {"detail": f"Neplatné údaje: {first}", "code": "validation_error", "errors": errors}, status_code=422
        )
