"""Supplier request and response contracts."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Country = Literal["Colombia", "USA"]
Currency = Literal["COP", "USD"]
Status = Literal["active", "suspended"]
Category = Literal[
    "carne",
    "verduras_y_hortalizas",
    "salsas_y_condimentos",
    "bebidas",
    "packaging",
    "productos_limpieza",
    "lacteos",
    "carbon_y_combustible",
]
PositiveRate = Annotated[float, Field(gt=0, allow_inf_nan=False, strict=True)]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SupplierCreate(StrictModel):
    name: Annotated[str, StringConstraints(min_length=1, strip_whitespace=True)]
    country: Country
    categories: Annotated[list[Category], Field(min_length=1)]
    rate_per_unit: PositiveRate
    currency: Currency
    status: Status
    contact_email: str | None = None
    notes: str | None = None

    @model_validator(mode="after")
    def validate_currency(self) -> "SupplierCreate":
        if (self.country, self.currency) not in (("Colombia", "COP"), ("USA", "USD")):
            raise ValueError("Currency must be COP for Colombia or USD for USA")
        return self


class Supplier(SupplierCreate):
    id: int
    updated_at: datetime


class RateUpdate(StrictModel):
    rate_per_unit: PositiveRate


class StatusUpdate(StrictModel):
    status: Status
