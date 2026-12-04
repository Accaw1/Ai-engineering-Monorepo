"""Supplier directory endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Response, status

from .. import supplier_database as store
from ..auth_security import require_staff
from ..supplier_models import Category, Country, RateUpdate, StatusUpdate, Supplier, SupplierCreate

router = APIRouter(prefix="/suppliers", tags=["suppliers"], dependencies=[Depends(require_staff)])


def require_supplier(item: Supplier | None) -> Supplier:
    if item is None:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return item


@router.post("", response_model=Supplier, status_code=status.HTTP_201_CREATED)
def create_supplier(item: SupplierCreate) -> Supplier:
    return store.create_supplier(item)


@router.get("", response_model=list[Supplier])
def list_suppliers(country: Country | None = None, category: Category | None = None) -> list[Supplier]:
    return store.list_suppliers(country, category)


@router.get("/{supplier_id}", response_model=Supplier)
def get_supplier(supplier_id: int) -> Supplier:
    return require_supplier(store.get_supplier(supplier_id))


@router.patch("/{supplier_id}/rate", response_model=Supplier)
def update_rate(supplier_id: int, update: RateUpdate) -> Supplier:
    return require_supplier(store.update_supplier(supplier_id, {"rate_per_unit": update.rate_per_unit}))


@router.patch("/{supplier_id}/status", response_model=Supplier)
def update_status(supplier_id: int, update: StatusUpdate) -> Supplier:
    return require_supplier(store.update_supplier(supplier_id, {"status": update.status}))


@router.delete("/{supplier_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_supplier(supplier_id: int) -> Response:
    if not store.delete_supplier(supplier_id):
        raise HTTPException(status_code=404, detail="Supplier not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
