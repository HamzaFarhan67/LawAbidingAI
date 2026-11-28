"""Witness registration and listing."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.permissions import CaseAccess
from app.models.testimony import Testimony
from app.models.witness import Witness
from app.schemas.witness import WitnessCreate, WitnessRead
from app.services import audit_service


def _next_identifier(db: Session, case_id: str) -> str:
    existing = db.scalars(select(Witness.identifier).where(Witness.case_id == case_id)).all()
    highest = 0
    for identifier in existing:
        if identifier.startswith("W") and identifier[1:].isdigit():
            highest = max(highest, int(identifier[1:]))
    return f"W{highest + 1:03d}"


def _testimony_count(db: Session, witness_id: str) -> int:
    return (
        db.scalar(
            select(func.count())
            .select_from(Testimony)
            .where(Testimony.witness_id == witness_id)
        )
        or 0
    )


def to_read(db: Session, witness: Witness) -> WitnessRead:
    return WitnessRead.model_validate(witness).model_copy(
        update={"testimony_count": _testimony_count(db, witness.id)}
    )


def create_witness(db: Session, access: CaseAccess, payload: WitnessCreate) -> WitnessRead:
    witness = Witness(
        case_id=access.case.id,
        identifier=_next_identifier(db, access.case.id),
        display_name=payload.display_name,
    )
    db.add(witness)
    audit_service.record(
        db,
        action="witness.created",
        target_type="witness",
        target_id=witness.id,
        case_id=access.case.id,
        user_id=access.user.id,
        metadata={"identifier": witness.identifier},
    )
    db.commit()
    db.refresh(witness)
    return to_read(db, witness)


def list_witnesses(db: Session, case_id: str) -> list[WitnessRead]:
    witnesses = db.scalars(
        select(Witness).where(Witness.case_id == case_id).order_by(Witness.identifier)
    ).all()
    return [to_read(db, witness) for witness in witnesses]
