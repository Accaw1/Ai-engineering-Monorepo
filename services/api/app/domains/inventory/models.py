"""SQLModel tables for Brasaland ingredients and immutable stock ledger."""

from datetime import datetime, timezone

from sqlalchemy import CheckConstraint
from sqlmodel import Field, SQLModel


class Ingredient(SQLModel, table=True):
    __tablename__ = "inventory_ingredients"
    __table_args__ = (
        CheckConstraint("unit IN ('kg', 'litre', 'unit')", name="ck_ingredient_unit"),
        CheckConstraint(
            "category IN ('meat', 'produce', 'sauce', 'beverage', 'packaging', 'cleaning')",
            name="ck_ingredient_category",
        ),
        CheckConstraint("country IN ('CO', 'US')", name="ck_ingredient_country"),
    )

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(min_length=1, max_length=200, index=True)
    sku: str = Field(min_length=1, max_length=64, unique=True, index=True)
    unit: str
    category: str
    country: str


class IngredientEntry(SQLModel, table=True):
    __tablename__ = "inventory_ingredient_entries"
    __table_args__ = (CheckConstraint("quantity > 0", name="ck_entry_quantity_positive"),)

    id: int | None = Field(default=None, primary_key=True)
    ingredient_id: int = Field(foreign_key="inventory_ingredients.id", index=True)
    quantity: float
    supplier_name: str = Field(min_length=1, max_length=200)
    location_id: int
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc), index=True)
    user_uuid: str = Field(min_length=1, max_length=64, index=True)


class IngredientExit(SQLModel, table=True):
    __tablename__ = "inventory_ingredient_exits"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_exit_quantity_positive"),
        CheckConstraint("reason IN ('consumption', 'waste')", name="ck_exit_reason"),
    )

    id: int | None = Field(default=None, primary_key=True)
    ingredient_id: int = Field(foreign_key="inventory_ingredients.id", index=True)
    quantity: float
    reason: str
    location_id: int
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc), index=True)
    user_uuid: str = Field(min_length=1, max_length=64, index=True)
