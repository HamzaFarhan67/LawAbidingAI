"""Case creation, listing and read models."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.enums import Role
from app.models.case import Case, CaseMembership
from app.models.testimony import Testimony
from app.models.user import User
from app.models.witness import Witness
from app.schemas.case import CaseCreate, CaseRead
from app.services import audit_service


def _counts(db: Session, case_id: str) -> tuple[int, int]:
    witness_count = (
        db.scalar(select(func.count()).select_from(Witness).where(Witness.case_id == case_id)) or 0
    )
    testimony_count = (
        db.scalar(
            select(func.count()).select_from(Testimony).where(Testimony.case_id == case_id)
        )
        or 0
    )
    return witness_count, testimony_count


def to_read(db: Session, case: Case, role: str | None = None) -> CaseRead:
    witness_count, testimony_count = _counts(db, case.id)
    return CaseRead.model_validate(case).model_copy(
        update={
            "witness_count": witness_count,
            "testimony_count": testimony_count,
            "role": role,
        }
    )


def create_case(db: Session, user: User, payload: CaseCreate) -> CaseRead:
    case = Case(
        title=payload.title.strip(),
        description=payload.description.strip(),
        created_by=user.id,
    )
    db.add(case)
    db.flush()

    membership = CaseMembership(
        case_id=case.id,
        user_id=user.id,
        role=Role.OPERATOR.value,
        permissions={"manage_case": True, "approve_updates": True},
    )
    db.add(membership)
    audit_service.record(
        db,
        action="case.created",
        target_type="case",
        target_id=case.id,
        case_id=case.id,
        user_id=user.id,
        metadata={"title": case.title},
    )
    db.commit()
    db.refresh(case)
    return to_read(db, case, role=Role.OPERATOR.value)


def list_cases(db: Session, user: User) -> list[CaseRead]:
    rows = db.execute(
        select(Case, CaseMembership.role)
        .join(CaseMembership, CaseMembership.case_id == Case.id)
        .where(CaseMembership.user_id == user.id)
        .order_by(Case.updated_at.desc())
    ).all()
    return [to_read(db, case, role=role) for case, role in rows]


def list_witnesses_for_case(db: Session, case_id: str) -> list[Witness]:
    return list(
        db.scalars(
            select(Witness).where(Witness.case_id == case_id).order_by(Witness.identifier)
        )
    )


def list_testimonies_for_case(db: Session, case_id: str) -> list[Testimony]:
    return list(
        db.scalars(
            select(Testimony)
            .where(Testimony.case_id == case_id)
            .order_by(Testimony.submitted_at.desc())
        )
    )
