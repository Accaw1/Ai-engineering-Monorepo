"""Single-process TinyDB storage for the protected talent pipeline."""

import os
from datetime import datetime, timezone
from pathlib import Path
from threading import RLock
from uuid import uuid4

from tinydb import Query, TinyDB

from .talent_models import Candidate, CandidateInput, CandidatePatch, Note, NoteInput

_lock = RLock()


def database_path() -> Path:
    configured = os.environ.get("BRASALAND_TALENT_DB")
    return Path(configured).expanduser() if configured else Path.home() / ".brasaland" / "talent.json"


def open_database() -> TinyDB:
    path = database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    return TinyDB(path, ensure_ascii=False)


def timestamp() -> str:
    return datetime.now(timezone.utc).isoformat()


def _candidate(data: dict, notes: list) -> Candidate:
    return Candidate.model_validate({**data, "notes_count": len(notes)})


def list_candidates() -> list[Candidate]:
    with _lock, open_database() as db:
        counts: dict[str, int] = {}
        for note in db.table("notes").all():
            candidate_id = note["record_id"]
            counts[candidate_id] = counts.get(candidate_id, 0) + 1
        return [
            Candidate.model_validate({**row, "notes_count": counts.get(row["id"], 0)})
            for row in db.table("candidates").all()
        ]


def get_candidate(candidate_id: str) -> Candidate | None:
    with _lock, open_database() as db:
        candidate = db.table("candidates").get(Query().id == candidate_id)
        if candidate is None:
            return None
        notes = db.table("notes").search(Query().record_id == candidate_id)
        return _candidate(candidate, notes)


def create_candidate(item: CandidateInput) -> Candidate:
    with _lock, open_database() as db:
        now = timestamp()
        data = {
            **item.model_dump(mode="json"), "id": str(uuid4()), "status": "received",
            "stage": "pending", "applied_at": now, "updated_at": now,
        }
        db.table("candidates").insert(data)
        return _candidate(data, [])


def update_candidate(candidate_id: str, item: CandidateInput | CandidatePatch) -> Candidate | None:
    with _lock, open_database() as db:
        table = db.table("candidates")
        query = Query().id == candidate_id
        if table.get(query) is None:
            return None
        changes = item.model_dump(mode="json", exclude_none=True)
        if isinstance(item, CandidateInput):
            changes = item.model_dump(mode="json")
        changes["updated_at"] = timestamp()
        table.update(changes, query)
        data = table.get(query)
        assert data is not None
        return _candidate(data, db.table("notes").search(Query().record_id == candidate_id))


def list_notes(candidate_id: str) -> list[Note] | None:
    with _lock, open_database() as db:
        if not db.table("candidates").contains(Query().id == candidate_id):
            return None
        return [Note.model_validate(row) for row in db.table("notes").search(Query().record_id == candidate_id)]


def create_note(candidate_id: str, item: NoteInput) -> Note | None:
    with _lock, open_database() as db:
        if not db.table("candidates").contains(Query().id == candidate_id):
            return None
        data = {**item.model_dump(), "id": str(uuid4()), "record_id": candidate_id, "created_at": timestamp()}
        db.table("notes").insert(data)
        return Note.model_validate(data)


def delete_note(candidate_id: str, note_id: str) -> bool:
    with _lock, open_database() as db:
        return bool(db.table("notes").remove((Query().record_id == candidate_id) & (Query().id == note_id)))
