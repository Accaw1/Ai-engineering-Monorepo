"""Persistent supplier storage for a single API process."""

import os
from datetime import datetime, timezone
from pathlib import Path
from threading import RLock

from tinydb import Query, TinyDB

from .supplier_models import Supplier, SupplierCreate

_lock = RLock()


def database_path() -> Path:
    configured = os.environ.get("BRASALAND_SUPPLIERS_DB")
    return Path(configured).expanduser() if configured else Path.home() / ".brasaland" / "suppliers.json"


def open_database() -> TinyDB:
    path = database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    return TinyDB(path, ensure_ascii=False)


def _insert_seed(db: TinyDB) -> int:
    from .seed import SUPPLIERS_SEED

    table = db.table("suppliers")
    supplier = Query()
    inserted = 0
    for raw in SUPPLIERS_SEED:
        item = SupplierCreate.model_validate(raw)
        if not table.contains((supplier.name == item.name) & (supplier.country == item.country)):
            data = item.model_dump(mode="json")
            data["updated_at"] = datetime.now(timezone.utc).isoformat()
            table.insert(data)
            inserted += 1
    return inserted


def seed_database() -> int:
    with _lock, open_database() as db:
        inserted = _insert_seed(db)
        db.table("metadata").upsert({"initialized": True}, Query().initialized == True)
        return inserted


def initialize_database() -> None:
    with _lock, open_database() as db:
        if not db.table("metadata").contains(Query().initialized == True):
            _insert_seed(db)
            db.table("metadata").insert({"initialized": True})


def list_suppliers(country: str | None = None, category: str | None = None) -> list[Supplier]:
    with _lock, open_database() as db:
        documents = db.table("suppliers").all()
        return [
            Supplier.model_validate({**item, "id": item.doc_id})
            for item in documents
            if (country is None or item["country"] == country)
            and (category is None or category in item["categories"])
        ]


def get_supplier(supplier_id: int) -> Supplier | None:
    with _lock, open_database() as db:
        item = db.table("suppliers").get(doc_id=supplier_id)
        return Supplier.model_validate({**item, "id": item.doc_id}) if item is not None else None


def create_supplier(item: SupplierCreate) -> Supplier:
    with _lock, open_database() as db:
        data = item.model_dump(mode="json")
        data["updated_at"] = datetime.now(timezone.utc).isoformat()
        supplier_id = db.table("suppliers").insert(data)
        return Supplier.model_validate({**data, "id": supplier_id})


def update_supplier(supplier_id: int, changes: dict) -> Supplier | None:
    with _lock, open_database() as db:
        table = db.table("suppliers")
        if table.get(doc_id=supplier_id) is None:
            return None
        if "rate_per_unit" in changes:
            changes = {**changes, "updated_at": datetime.now(timezone.utc).isoformat()}
        table.update(changes, doc_ids=[supplier_id])
        item = table.get(doc_id=supplier_id)
        assert item is not None
        return Supplier.model_validate({**item, "id": item.doc_id})


def delete_supplier(supplier_id: int) -> bool:
    with _lock, open_database() as db:
        table = db.table("suppliers")
        if table.get(doc_id=supplier_id) is None:
            return False
        return bool(table.remove(doc_ids=[supplier_id]))
