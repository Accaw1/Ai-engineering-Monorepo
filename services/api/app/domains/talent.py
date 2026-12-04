"""Manager- and administrator-only candidate pipeline endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Response, status

from .. import talent_store
from ..auth_security import require_staff
from ..talent_models import Candidate, CandidateInput, CandidatePatch, CandidateStage, CandidateStatus, Note, NoteInput

router = APIRouter(prefix="/talent/records", tags=["talent"], dependencies=[Depends(require_staff)])


def require_candidate(candidate: Candidate | None) -> Candidate:
    if candidate is None:
        raise HTTPException(status_code=404, detail="Candidate not found")
    return candidate


@router.get("")
def list_candidates(status: CandidateStatus | None = None, stage: CandidateStage | None = None):
    items = [item for item in talent_store.list_candidates()
             if (status is None or item.status == status) and (stage is None or item.stage == stage)]
    return {"total": len(items), "page": 1, "limit": len(items), "data": items}


@router.post("", response_model=Candidate, status_code=status.HTTP_201_CREATED)
def create_candidate(item: CandidateInput) -> Candidate:
    return talent_store.create_candidate(item)


@router.get("/{candidate_id}", response_model=Candidate)
def get_candidate(candidate_id: str) -> Candidate:
    return require_candidate(talent_store.get_candidate(candidate_id))


@router.put("/{candidate_id}", response_model=Candidate)
def update_candidate(candidate_id: str, item: CandidateInput) -> Candidate:
    return require_candidate(talent_store.update_candidate(candidate_id, item))


@router.patch("/{candidate_id}", response_model=Candidate)
def patch_candidate(candidate_id: str, item: CandidatePatch) -> Candidate:
    return require_candidate(talent_store.update_candidate(candidate_id, item))


@router.get("/{candidate_id}/notes")
def list_notes(candidate_id: str):
    notes = talent_store.list_notes(candidate_id)
    if notes is None:
        raise HTTPException(status_code=404, detail="Candidate not found")
    return {"data": notes, "meta": {"total": len(notes)}}


@router.post("/{candidate_id}/notes", response_model=Note, status_code=status.HTTP_201_CREATED)
def create_note(candidate_id: str, item: NoteInput) -> Note:
    note = talent_store.create_note(candidate_id, item)
    if note is None:
        raise HTTPException(status_code=404, detail="Candidate not found")
    return note


@router.delete("/{candidate_id}/notes/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_note(candidate_id: str, note_id: str) -> Response:
    if not talent_store.delete_note(candidate_id, note_id):
        raise HTTPException(status_code=404, detail="Note not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
