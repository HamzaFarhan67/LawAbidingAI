"""Authentication and case-scoped authorisation dependencies.

Every route resolves access here. Frontend visibility is never the security boundary.
"""

from dataclasses import dataclass

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import Role
from app.core.errors import AppError
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.case import Case, CaseMembership
from app.models.media_asset import MediaAsset
from app.models.testimony import Testimony
from app.models.user import User
from app.models.witness import Witness

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or not credentials.credentials:
        raise AppError(401, "not_authenticated", "Authentication required.")
    payload = decode_access_token(credentials.credentials)
    user = db.get(User, payload["sub"])
    if user is None or not user.is_active:
        raise AppError(401, "invalid_user", "This account is not available.")
    return user


def require_operator(user: User = Depends(get_current_user)) -> User:
    if user.role != Role.OPERATOR.value:
        raise AppError(403, "operator_required", "This action requires the operator role.")
    return user


@dataclass(frozen=True)
class CaseAccess:
    case: Case
    membership: CaseMembership
    user: User

    @property
    def is_operator(self) -> bool:
        return self.membership.role == Role.OPERATOR.value


@dataclass(frozen=True)
class WitnessAccess:
    witness: Witness
    case_access: CaseAccess


@dataclass(frozen=True)
class TestimonyAccess:
    testimony: Testimony
    case_access: CaseAccess


@dataclass(frozen=True)
class MediaAccess:
    asset: MediaAsset
    case_access: CaseAccess


def require_case_access(db: Session, user: User, case_id: str) -> CaseAccess:
    case = db.get(Case, case_id)
    if case is None:
        raise AppError(404, "case_not_found", "Case not found.")
    membership = db.scalar(
        select(CaseMembership).where(
            CaseMembership.case_id == case_id,
            CaseMembership.user_id == user.id,
        )
    )
    if membership is None:
        # Do not reveal the existence of cases the user cannot access.
        raise AppError(404, "case_not_found", "Case not found.")
    return CaseAccess(case=case, membership=membership, user=user)


def get_case_access(
    case_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> CaseAccess:
    return require_case_access(db, user, case_id)


def require_case_operator(access: CaseAccess = Depends(get_case_access)) -> CaseAccess:
    if not access.is_operator:
        raise AppError(403, "operator_required", "This action requires the case operator role.")
    return access


def get_witness_access(
    witness_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> WitnessAccess:
    witness = db.get(Witness, witness_id)
    if witness is None:
        raise AppError(404, "witness_not_found", "Witness not found.")
    return WitnessAccess(
        witness=witness,
        case_access=require_case_access(db, user, witness.case_id),
    )


def get_testimony_access(
    testimony_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> TestimonyAccess:
    testimony = db.get(Testimony, testimony_id)
    if testimony is None:
        raise AppError(404, "testimony_not_found", "Testimony not found.")
    return TestimonyAccess(
        testimony=testimony,
        case_access=require_case_access(db, user, testimony.case_id),
    )


def get_media_access(
    asset_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MediaAccess:
    asset = db.get(MediaAsset, asset_id)
    if asset is None:
        raise AppError(404, "media_not_found", "Media asset not found.")
    return MediaAccess(
        asset=asset,
        case_access=require_case_access(db, user, asset.case_id),
    )


def ensure_case_operator(access: CaseAccess) -> None:
    if not access.is_operator:
        raise AppError(403, "operator_required", "This action requires the case operator role.")
