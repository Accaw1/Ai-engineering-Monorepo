"""SQLite-backed API tests for the inventory ledger."""

import os
import tempfile
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, SQLModel, create_engine, select

from app import auth_store
from app.auth_models import UserCreate
from app.auth_security import create_access_token
from app.domains.inventory.database import get_db
from app.domains.inventory.models import Ingredient, IngredientEntry, IngredientExit
from app.main import create_app

SECRET = "inventory-tests-secret-key-1234567890"


@pytest.fixture()
def inventory_api():
    with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ, {
        "BRASALAND_AUTH_DB": str(Path(directory) / "auth.json"),
        "BRASALAND_SUPPLIERS_DB": str(Path(directory) / "suppliers.json"),
        "BRASALAND_TALENT_DB": str(Path(directory) / "talent.json"),
        "JWT_SECRET_KEY": SECRET,
        "ACCESS_TOKEN_EXPIRE_MINUTES": "30",
        "DATABASE_URL": "",
    }):
        engine = create_engine(f"sqlite:///{Path(directory) / 'inventory.sqlite'}", connect_args={"check_same_thread": False})
        SQLModel.metadata.create_all(engine)

        def get_test_db():
            with Session(engine) as session:
                yield session

        app = create_app()
        app.dependency_overrides[get_db] = get_test_db
        user = auth_store.create_user(UserCreate(email="inventory@example.com", password="test-password", name="Manager"))
        token = create_access_token(user.id)
        with TestClient(app) as client:
            yield client, user, token, engine
        engine.dispose()


def test_products_auth_and_stock_ledger(inventory_api):
    client, user, token, engine = inventory_api
    assert client.get("/inventory/products").status_code == 200
    assert client.post("/inventory/products", json={
        "name": "Beef brisket", "sku": "BRS-BEEF-001", "unit": "kg", "category": "meat", "country": "CO"
    }).status_code == 401
    headers = {"Authorization": f"Bearer {token}"}
    created = client.post("/inventory/products", headers=headers, json={
        "name": "Beef brisket", "sku": "BRS-BEEF-001", "unit": "kg", "category": "meat", "country": "CO"
    })
    assert created.status_code == 201
    ingredient = created.json()
    assert ingredient["current_stock"] == 0
    assert ingredient["country"] == "CO"

    inbound = client.post("/inventory/orders/inbound", headers=headers, json={
        "ingredient_id": ingredient["id"], "quantity": 20, "supplier_name": "Carnes del Valle S.A.", "location_id": 1
    })
    assert inbound.status_code == 201
    assert inbound.json()["user_uuid"] == user.id
    outbound = client.post("/inventory/orders/outbound", headers=headers, json={
        "ingredient_id": ingredient["id"], "quantity": 3, "reason": "waste", "location_id": 1
    })
    assert outbound.status_code == 201
    assert outbound.json()["user_uuid"] == user.id
    assert client.get(f"/inventory/products/{ingredient['id']}").json()["current_stock"] == 17

    insufficient = client.post("/inventory/orders/outbound", headers=headers, json={
        "ingredient_id": ingredient["id"], "quantity": 18, "reason": "consumption", "location_id": 1
    })
    assert insufficient.status_code == 400
    assert insufficient.json()["detail"] == "Insufficient stock for ingredient 'Beef brisket'. Available: 17.0, requested: 18.0."
    orders = client.get("/inventory/orders").json()
    assert len(orders) == 2
    assert {order["type"] for order in orders} == {"entry", "exit"}
    assert all(order["ingredient_name"] == "Beef brisket" for order in orders)

    with Session(engine) as session:
        assert len(session.exec(select(IngredientEntry)).all()) == 1
        assert len(session.exec(select(IngredientExit)).all()) == 1


def test_reason_location_and_foreign_key_validation(inventory_api):
    client, _, token, _ = inventory_api
    headers = {"Authorization": f"Bearer {token}"}
    response = client.post("/inventory/orders/outbound", headers=headers, json={
        "ingredient_id": 1, "quantity": 1, "reason": "spillage", "location_id": 15
    })
    assert response.status_code == 422

    response = client.post("/inventory/orders/inbound", headers=headers, json={
        "ingredient_id": 900, "quantity": 1, "supplier_name": "Supplier", "location_id": 1
    })
    assert response.status_code == 404
