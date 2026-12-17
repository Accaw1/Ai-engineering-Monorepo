"""Idempotently load the Brasaland minimum ingredient ledger seed data.

Run after registering at least one user and configuring DATABASE_URL:
    python -m app.domains.inventory.seed
"""

from __future__ import annotations

import os
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from sqlmodel import Session, select

from ... import auth_store
from .database import get_engine, initialize_inventory_database
from .models import Ingredient, IngredientEntry, IngredientExit

INGREDIENTS = [
    {"name": "Beef brisket", "sku": "BRS-BEEF-001", "unit": "kg", "category": "meat", "country": "CO"},
    {"name": "Pork ribs", "sku": "BRS-PORK-001", "unit": "kg", "category": "meat", "country": "US"},
    {"name": "Chimichurri sauce", "sku": "BRS-SAUCE-001", "unit": "litre", "category": "sauce", "country": "CO"},
    {"name": "House BBQ sauce", "sku": "BRS-SAUCE-002", "unit": "litre", "category": "sauce", "country": "US"},
    {"name": "Yuca (cassava)", "sku": "BRS-PROD-001", "unit": "kg", "category": "produce", "country": "CO"},
    {"name": "Takeaway box (M)", "sku": "BRS-PKG-001", "unit": "unit", "category": "packaging", "country": "CO"},
]


def seed_inventory() -> dict[str, int]:
    load_dotenv(Path(__file__).resolve().parents[3] / ".env", override=False)
    database_url = os.environ.get("DATABASE_URL", "").strip()
    if not database_url:
        raise RuntimeError("Set DATABASE_URL to the Supabase PostgreSQL connection string before seeding.")
    if "[YOUR-DATABASE-PASSWORD]" in database_url or "[YOUR-PASSWORD]" in database_url:
        raise RuntimeError("Replace the password placeholder in services/api/.env with your real Supabase database password.")
    users = auth_store.list_users()
    if not users:
        raise RuntimeError("Register a TinyDB user before seeding so order user_uuid values reference a real user.")
    user_uuid = users[0].id
    initialize_inventory_database()
    counts = {"ingredients": 0, "entries": 0, "exits": 0}
    now = datetime.now(timezone.utc)
    with Session(get_engine()) as session:
        for data in INGREDIENTS:
            ingredient = session.exec(select(Ingredient).where(Ingredient.sku == data["sku"])).first()
            if ingredient is None:
                ingredient = Ingredient(**data)
                session.add(ingredient)
                session.flush()
                counts["ingredients"] += 1

        session.flush()
        ingredients = {item.sku: item for item in session.exec(select(Ingredient)).all()}
        entry_seeds = [
            ("BRS-BEEF-001", 50, "Carnes del Valle S.A.", 1),
            ("BRS-BEEF-001", 30, "Carnes del Valle S.A.", 1),
            ("BRS-PORK-001", 20, "MiamiMeat Co.", 8),
            ("BRS-SAUCE-001", 15, "Salsas Artesanales Ltda.", 1),
        ]
        for sku, quantity, supplier, location_id in entry_seeds:
            exists = session.exec(select(IngredientEntry).where(
                IngredientEntry.ingredient_id == ingredients[sku].id,
                IngredientEntry.supplier_name == supplier,
                IngredientEntry.quantity == quantity,
            )).first()
            if exists is None:
                session.add(IngredientEntry(
                    ingredient_id=ingredients[sku].id, quantity=quantity, supplier_name=supplier,
                    location_id=location_id, created_at=now, user_uuid=user_uuid,
                ))
                counts["entries"] += 1

        exit_seeds = [
            ("BRS-BEEF-001", 10, "consumption", 1),
            ("BRS-BEEF-001", 2, "waste", 1),
            ("BRS-PORK-001", 5, "consumption", 8),
        ]
        for sku, quantity, reason, location_id in exit_seeds:
            exists = session.exec(select(IngredientExit).where(
                IngredientExit.ingredient_id == ingredients[sku].id,
                IngredientExit.quantity == quantity,
                IngredientExit.reason == reason,
            )).first()
            if exists is None:
                session.add(IngredientExit(
                    ingredient_id=ingredients[sku].id, quantity=quantity, reason=reason,
                    location_id=location_id, created_at=now, user_uuid=user_uuid,
                ))
                counts["exits"] += 1
        session.commit()
    return counts


def main() -> int:
    counts = seed_inventory()
    print("Seeded inventory: " + ", ".join(f"{key}={value}" for key, value in counts.items()))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
