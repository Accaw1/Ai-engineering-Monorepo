"""Brasaland central FastAPI application."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .domains.incidents.router import router as incidents_router


def create_app() -> FastAPI:
    application = FastAPI(
        title="Brasaland API",
        version="0.1.0",
        description="Central API for Brasaland Digital internal operations.",
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=("http://localhost:5173", "http://127.0.0.1:5173"),
        allow_methods=("GET", "POST"),
        allow_headers=("Content-Type",),
    )
    application.include_router(incidents_router)

    @application.get("/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return application


app = create_app()
