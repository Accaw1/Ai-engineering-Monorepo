"""SQLite incident repository with database-enforced Brasaland constraints."""
import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from threading import RLock
from .models import BRANCHES, CATEGORIES, ORIGINS, STATUSES, Incident, utc_now

_lock = RLock()
def _path() -> Path:
    configured = os.environ.get("BRASALAND_INCIDENTS_DB")
    return Path(configured).expanduser() if configured else Path.home() / ".brasaland" / "incidents.sqlite3"
def _connect():
    path = _path(); path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA journal_mode=WAL")
    connection.execute(f"""CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY, title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 200),
      description TEXT NOT NULL CHECK(length(trim(description)) BETWEEN 1 AND 10000),
      category TEXT NOT NULL CHECK(category IN ({','.join(repr(x) for x in CATEGORIES)})),
      status TEXT NOT NULL CHECK(status IN ({','.join(repr(x) for x in STATUSES)})),
      origin TEXT NOT NULL CHECK(origin IN ({','.join(repr(x) for x in ORIGINS)})),
      branch TEXT NOT NULL CHECK(branch IN ({','.join(repr(x) for x in BRANCHES)})),
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, source_incident_id TEXT UNIQUE
    )""")
    connection.execute("CREATE INDEX IF NOT EXISTS ix_incidents_status ON incidents(status)")
    connection.execute("CREATE INDEX IF NOT EXISTS ix_incidents_category ON incidents(category)")
    connection.execute("CREATE INDEX IF NOT EXISTS ix_incidents_branch_created ON incidents(branch, created_at)")
    return connection
def _item(row):
    if row is None: return None
    values = dict(row); values.pop("source_incident_id", None)
    return Incident.model_validate(values)
def list_incidents(filters=None):
    filters = filters or {}; clauses=[]; values=[]
    for key, value in filters.items(): clauses.append(f"{key} = ?"); values.append(value)
    sql = "SELECT * FROM incidents" + (" WHERE " + " AND ".join(clauses) if clauses else "") + " ORDER BY created_at DESC, id DESC"
    with _lock, _connect() as db: rows = db.execute(sql, values).fetchall()
    return [_item(row) for row in rows]
def get_incident(incident_id):
    with _lock, _connect() as db: return _item(db.execute("SELECT * FROM incidents WHERE id = ?", (incident_id,)).fetchone())
def _insert(values, csv_id=None):
    now=utc_now().isoformat(); payload={**values, "id": values.get("id") or uuid.uuid4().hex, "created_at": values.get("created_at") or now, "updated_at": values.get("updated_at") or now}
    item=Incident.model_validate(payload)
    columns=("id","title","description","category","status","origin","branch","created_at","updated_at","source_incident_id")
    data=item.model_dump(mode="json"); params=tuple(data.get(key) for key in columns[:-1]) + (csv_id,)
    with _lock, _connect() as db: db.execute(f"INSERT INTO incidents ({','.join(columns)}) VALUES ({','.join('?' for _ in columns)})", params)
    return item
def create_incident(values): return _insert(values)
def insert_seed_if_new(values, csv_id):
    try: _insert(values, csv_id); return True
    except sqlite3.IntegrityError as exc:
        if "source_incident_id" in str(exc): return False
        raise
def update_status(incident_id, status):
    with _lock, _connect() as db:
        changed=db.execute("UPDATE incidents SET status = ?, updated_at = ? WHERE id = ?", (status, utc_now().isoformat(), incident_id)).rowcount
        return _item(db.execute("SELECT * FROM incidents WHERE id = ?", (incident_id,)).fetchone()) if changed else None
