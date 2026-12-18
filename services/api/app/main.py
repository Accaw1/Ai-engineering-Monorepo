"""Brasaland central FastAPI application."""

import logging
import os
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from dotenv import load_dotenv

from .auth_security import auth_settings
from .domains.auth import router as auth_router
from .domains.incidents.router import router as incidents_router
from .domains.incidents.management_router import router as incident_management_router
from .domains.inventory.database import initialize_inventory_database
from .domains.inventory.router import router as inventory_router
from .domains.profiles import router as profiles_router
from .domains.suppliers import router as suppliers_router
from .domains.talent import router as talent_router
from .domains.users import router as users_router
from .supplier_database import initialize_database

logger = logging.getLogger(__name__)


def create_app() -> FastAPI:
    from contextlib import asynccontextmanager

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        load_dotenv(Path(__file__).resolve().parent.parent / ".env", override=False)
        auth_settings()
        initialize_database()
        # DATABASE_URL is optional for auth-only development/test setups.
        if os.environ.get("DATABASE_URL", "").strip():
            initialize_inventory_database()
        yield

    application = FastAPI(
        title="Brasaland API",
        version="0.1.0",
        description="Central API for Brasaland Digital internal operations.",
        lifespan=lifespan,
    )

    @application.middleware("http")
    async def unexpected_error(request: Request, call_next):
        try:
            return await call_next(request)
        except Exception as exc:
            logger.error("Request failed unexpectedly (%s).", type(exc).__name__)
            return JSONResponse(
                status_code=500,
                content={"detail": "The service could not complete the request. Please try again later."},
            )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=("http://localhost:5173", "http://127.0.0.1:5173"),
        allow_methods=("GET", "POST", "PUT", "PATCH", "DELETE"),
        allow_headers=("Content-Type", "Authorization"),
    )
    application.include_router(auth_router)
    application.include_router(users_router)
    application.include_router(profiles_router)
    application.include_router(incident_management_router)
    application.include_router(incidents_router)
    application.include_router(suppliers_router)
    application.include_router(talent_router)
    application.include_router(inventory_router)

    @application.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        details = [
            {
                "type": error["type"],
                "loc": error["loc"][:-1] if error["type"] == "extra_forbidden" else error["loc"],
                "msg": error["msg"],
            }
            for error in exc.errors()
        ]
        return JSONResponse(status_code=422, content={"detail": details})

    @application.get("/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return application


app = create_app()
