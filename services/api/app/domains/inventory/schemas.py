"""Strict request/response contracts for inventory endpoints."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

NonEmpty = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
PositiveQuantity = Annotated[float, Field(gt=0, allow_inf_nan=False)]
LocationId = Annotated[int, Field(ge=1, le=14)]
Unit = Literal["kg", "litre", "unit"]
Category = Literal["meat", "produce", "sauce", "beverage", "packaging", "cleaning"]
Country = Literal["CO", "US"]
Reason = Literal["consumption", "waste"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class IngredientCreate(StrictModel):
    name: NonEmpty
    sku: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]
    unit: Unit
    category: Category
    country: Country


class IngredientResponse(IngredientCreate):
    id: int
    current_stock: float


class IngredientEntryCreate(StrictModel):
    ingredient_id: int = Field(gt=0)
    quantity: PositiveQuantity
    supplier_name: NonEmpty
    location_id: LocationId


class IngredientEntryResponse(IngredientEntryCreate):
    id: int
    created_at: datetime
    user_uuid: str


class IngredientExitCreate(StrictModel):
    ingredient_id: int = Field(gt=0)
    quantity: PositiveQuantity
    reason: Reason
    location_id: LocationId


class IngredientExitResponse(IngredientExitCreate):
    id: int
    created_at: datetime
    user_uuid: str


class IngredientOrder(StrictModel):
    id: int
    type: Literal["entry", "exit"]
    ingredient_id: int
    ingredient_name: str
    ingredient_sku: str
    quantity: float
    location_id: int
    created_at: datetime
    user_uuid: str
    supplier_name: str | None = None
    reason: Reason | None = None
