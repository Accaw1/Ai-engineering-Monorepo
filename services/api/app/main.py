"""Brasaland central FastAPI application."""

from fastapi import FastAPI, Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .domains.incidents.router import router as incidents_router
from .domains.suppliers import router as suppliers_router
from .supplier_database import initialize_database


def create_app() -> FastAPI:
    from contextlib import asynccontextmanager

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        initialize_database()
        yield

    application = FastAPI(
        title="Brasaland API",
        version="0.1.0",
        description="Central API for Brasaland Digital internal operations.",
        lifespan=lifespan,
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=("http://localhost:5173", "http://127.0.0.1:5173"),
        allow_methods=("GET", "POST", "PATCH", "DELETE"),
        allow_headers=("Content-Type",),
    )
    application.include_router(incidents_router)
    application.include_router(suppliers_router)

    @application.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        if not (request.url.path == "/suppliers" or request.url.path.startswith("/suppliers/")):
            return await request_validation_exception_handler(request, exc)
        details = [
            {"type": error["type"], "loc": error["loc"], "msg": error["msg"]}
            for error in exc.errors()
        ]
        return JSONResponse(status_code=422, content={"detail": details})

    @application.get("/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return application


app = create_app()
