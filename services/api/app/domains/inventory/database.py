"""Supabase-backed SQLModel engine and per-request inventory sessions."""

import os
from collections.abc import Generator
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

from sqlalchemy.engine import make_url
from sqlmodel import Session, SQLModel, create_engine


@lru_cache(maxsize=1)
def get_engine():
    load_dotenv(Path(__file__).resolve().parents[3] / ".env", override=False)
    database_url = os.environ.get("DATABASE_URL", "").strip()
    if not database_url:
        raise RuntimeError("DATABASE_URL must be configured for the Supabase inventory database")
    url = make_url(database_url)
    if url.drivername in ("postgres", "postgresql"):
        url = url.set(drivername="postgresql+psycopg2")
    return create_engine(url, pool_pre_ping=True)


def get_db() -> Generator[Session, None, None]:
    with Session(get_engine()) as session:
        yield session


def initialize_inventory_database() -> None:
    from .models import Ingredient, IngredientEntry, IngredientExit  # noqa: F401

    SQLModel.metadata.create_all(get_engine())
