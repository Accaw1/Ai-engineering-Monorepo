"""Brasaland inventory API routes backed by the Supabase ledger."""

import logging
from collections import defaultdict
from collections.abc import Sequence

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlmodel import select

from ...auth_models import StoredUser
from ...auth_security import get_current_user
from .database import get_db
from .models import Ingredient, IngredientEntry, IngredientExit
from .schemas import (
    IngredientCreate,
    IngredientEntryCreate,
    IngredientEntryResponse,
    IngredientExitCreate,
    IngredientExitResponse,
    IngredientOrder,
    IngredientResponse,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/inventory", tags=["inventory"])


def _stocks(session: Session, ingredients: Sequence[Ingredient]) -> dict[int, float]:
    if not ingredients:
        return {}
    ids = [ingredient.id for ingredient in ingredients if ingredient.id is not None]
    inbound = dict(session.exec(
        select(IngredientEntry.ingredient_id, func.sum(IngredientEntry.quantity))
        .where(IngredientEntry.ingredient_id.in_(ids))
        .group_by(IngredientEntry.ingredient_id)
    ).all())
    outbound = dict(session.exec(
        select(IngredientExit.ingredient_id, func.sum(IngredientExit.quantity))
        .where(IngredientExit.ingredient_id.in_(ids))
        .group_by(IngredientExit.ingredient_id)
    ).all())
    return {ingredient_id: float(inbound.get(ingredient_id, 0) or 0) - float(outbound.get(ingredient_id, 0) or 0)
            for ingredient_id in ids}


def _response(ingredient: Ingredient, stock: float) -> IngredientResponse:
    return IngredientResponse(
        id=ingredient.id, name=ingredient.name, sku=ingredient.sku, unit=ingredient.unit,
        category=ingredient.category, country=ingredient.country, current_stock=stock,
    )


def _handle_integrity_error(session: Session, exc: IntegrityError) -> None:
    session.rollback()
    # Keep backend/constraint details out of public responses.
    logger.warning("Inventory constraint rejected a write (%s)", type(exc).__name__)
    raise HTTPException(status_code=409, detail="Inventory record conflicts with existing data or references.") from exc


@router.get("/products", response_model=list[IngredientResponse])
def list_ingredients(session: Session = Depends(get_db)) -> list[IngredientResponse]:
    ingredients = list(session.exec(select(Ingredient).order_by(Ingredient.id)).all())
    stocks = _stocks(session, ingredients)
    return [_response(item, stocks[item.id]) for item in ingredients if item.id is not None]


@router.post("/products", response_model=IngredientResponse, status_code=status.HTTP_201_CREATED)
def create_ingredient(
    payload: IngredientCreate,
    session: Session = Depends(get_db),
    _user: StoredUser = Depends(get_current_user),
) -> IngredientResponse:
    ingredient = Ingredient.model_validate(payload.model_dump())
    session.add(ingredient)
    try:
        session.commit()
        session.refresh(ingredient)
    except IntegrityError as exc:
        _handle_integrity_error(session, exc)
    return _response(ingredient, 0.0)


@router.get("/products/{ingredient_id}", response_model=IngredientResponse)
def get_ingredient(ingredient_id: int, session: Session = Depends(get_db)) -> IngredientResponse:
    ingredient = session.get(Ingredient, ingredient_id)
    if ingredient is None:
        raise HTTPException(status_code=404, detail="Ingredient not found")
    return _response(ingredient, _stocks(session, [ingredient])[ingredient_id])


@router.post("/orders/inbound", response_model=IngredientEntryResponse, status_code=status.HTTP_201_CREATED)
def create_entry(
    payload: IngredientEntryCreate,
    session: Session = Depends(get_db),
    user: StoredUser = Depends(get_current_user),
) -> IngredientEntryResponse:
    if session.get(Ingredient, payload.ingredient_id) is None:
        raise HTTPException(status_code=404, detail="Ingredient not found")
    entry = IngredientEntry(**payload.model_dump(), user_uuid=user.id)
    session.add(entry)
    try:
        session.commit()
        session.refresh(entry)
    except IntegrityError as exc:
        _handle_integrity_error(session, exc)
    return IngredientEntryResponse.model_validate(entry, from_attributes=True)


@router.post("/orders/outbound", response_model=IngredientExitResponse, status_code=status.HTTP_201_CREATED)
def create_exit(
    payload: IngredientExitCreate,
    session: Session = Depends(get_db),
    user: StoredUser = Depends(get_current_user),
) -> IngredientExitResponse:
    ingredient = session.get(Ingredient, payload.ingredient_id)
    if ingredient is None:
        raise HTTPException(status_code=404, detail="Ingredient not found")

    # Serialize outbound attempts per ingredient to avoid concurrent overselling.
    # PostgreSQL takes this row lock only within this transaction; SQLite tests use normal reads.
    if session.get_bind().dialect.name == "postgresql":
        ingredient = session.exec(
            select(Ingredient).where(Ingredient.id == payload.ingredient_id).with_for_update()
        ).one()
    available = _stocks(session, [ingredient])[payload.ingredient_id]
    if payload.quantity > available:
        raise HTTPException(
            status_code=400,
            detail=f"Insufficient stock for ingredient '{ingredient.name}'. Available: {available}, requested: {payload.quantity}.",
        )

    exit_record = IngredientExit(**payload.model_dump(), user_uuid=user.id)
    session.add(exit_record)
    try:
        session.commit()
        session.refresh(exit_record)
    except IntegrityError as exc:
        _handle_integrity_error(session, exc)
    return IngredientExitResponse.model_validate(exit_record, from_attributes=True)


@router.get("/orders", response_model=list[IngredientOrder])
def list_orders(session: Session = Depends(get_db)) -> list[IngredientOrder]:
    entries = session.exec(
        select(IngredientEntry, Ingredient).join(Ingredient, IngredientEntry.ingredient_id == Ingredient.id)
    ).all()
    exits = session.exec(
        select(IngredientExit, Ingredient).join(Ingredient, IngredientExit.ingredient_id == Ingredient.id)
    ).all()
    orders: list[IngredientOrder] = []
    for entry, ingredient in entries:
        orders.append(IngredientOrder(
            id=entry.id, type="entry", ingredient_id=ingredient.id, ingredient_name=ingredient.name,
            ingredient_sku=ingredient.sku, quantity=entry.quantity, location_id=entry.location_id,
            created_at=entry.created_at, user_uuid=entry.user_uuid, supplier_name=entry.supplier_name,
        ))
    for exit_record, ingredient in exits:
        orders.append(IngredientOrder(
            id=exit_record.id, type="exit", ingredient_id=ingredient.id, ingredient_name=ingredient.name,
            ingredient_sku=ingredient.sku, quantity=exit_record.quantity, location_id=exit_record.location_id,
            created_at=exit_record.created_at, user_uuid=exit_record.user_uuid, reason=exit_record.reason,
        ))
    return sorted(orders, key=lambda order: (order.created_at, order.type, order.id), reverse=True)
