from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from .schemas import ErrorBody


class ApiError(Exception):
    """Error with a Czech message for the user and a stable machine code."""

    def __init__(self, status: int, code: str, detail: str, **extra):
        self.status, self.code, self.detail, self.extra = status, code, detail, extra


HTTP_MESSAGES = {
    404: ("not_found", "Požadovaná adresa neexistuje."),
    405: ("method_not_allowed", "Tato metoda není u adresy podporovaná."),
    413: ("too_large", "Požadavek je příliš velký."),
}


def responses(*codes: int) -> dict[int | str, dict]:
    return {c: {"model": ErrorBody} for c in codes}


def install(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(_req: Request, exc: ApiError):
        return JSONResponse({"detail": exc.detail, "code": exc.code, **exc.extra}, status_code=exc.status)

    @app.exception_handler(StarletteHTTPException)
    async def _http_error(_req: Request, exc: StarletteHTTPException):
        code, detail = HTTP_MESSAGES.get(exc.status_code, ("http_error", "Požadavek se nepodařilo zpracovat."))
        return JSONResponse({"detail": detail, "code": code}, status_code=exc.status_code, headers=exc.headers)

    @app.exception_handler(RequestValidationError)
    async def _validation(_req: Request, exc: RequestValidationError):
        errors = [{"loc": list(e["loc"]), "msg": e["msg"]} for e in exc.errors()]
        first = str(errors[0]["msg"]).removeprefix("Value error, ") if errors else ""
        return JSONResponse(
            {"detail": f"Neplatné údaje: {first}", "code": "validation_error", "errors": errors}, status_code=422
        )
