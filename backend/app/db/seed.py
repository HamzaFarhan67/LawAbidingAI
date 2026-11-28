"""Idempotent demo seed.

Run from the backend directory after installing dependencies:

    python -m app.db.seed

The seed applies Alembic migrations first, then creates the demo accounts, case and
witnesses. It never deletes existing records.
"""

import os
from pathlib import Path

from alembic.config import Config as AlembicConfig
from sqlalchemy import select

from alembic import command
from app.core.enums import Role
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import Case, CaseMembership, User, Witness

BACKEND_DIR = Path(__file__).resolve().parents[2]
CASE_TITLE = "Incident A - Shop Forecourt"

OPERATOR_EMAIL = "operator@example.com"
VIEWER_EMAIL = "viewer@example.com"


def upgrade_database() -> None:
    config = AlembicConfig(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    command.upgrade(config, "head")


def _get_or_create_user(db, *, email: str, name: str, role: Role, password: str) -> User:
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        user = User(
            name=name,
            email=email,
            password_hash=hash_password(password),
            role=role.value,
        )
        db.add(user)
        db.flush()
    return user


def seed() -> None:
    upgrade_database()

    operator_password = os.getenv("DEMO_OPERATOR_PASSWORD", "operator123")
    viewer_password = os.getenv("DEMO_VIEWER_PASSWORD", "viewer123")

    with SessionLocal() as db:
        operator = _get_or_create_user(
            db,
            email=OPERATOR_EMAIL,
            name="Case Operator",
            role=Role.OPERATOR,
            password=operator_password,
        )
        viewer = _get_or_create_user(
            db,
            email=VIEWER_EMAIL,
            name="Case Viewer",
            role=Role.VIEWER,
            password=viewer_password,
        )

        case = db.scalar(select(Case).where(Case.title == CASE_TITLE))
        if case is None:
            case = Case(
                title=CASE_TITLE,
                description=(
                    "Fictional demonstration incident. A vehicle approaches a convenience "
                    "shop forecourt, two people argue, a physical act occurs, and one person "
                    "leaves the scene."
                ),
                created_by=operator.id,
            )
            db.add(case)
            db.flush()

        for member, role, permissions in (
            (operator, Role.OPERATOR, {"manage_case": True, "approve_updates": True}),
            (viewer, Role.VIEWER, {}),
        ):
            existing_membership = db.scalar(
                select(CaseMembership).where(
                    CaseMembership.case_id == case.id,
                    CaseMembership.user_id == member.id,
                )
            )
            if existing_membership is None:
                db.add(
                    CaseMembership(
                        case_id=case.id,
                        user_id=member.id,
                        role=role.value,
                        permissions=permissions,
                    )
                )

        for identifier, display_name in (("W001", "Witness 1"), ("W002", "Witness 2")):
            existing = db.scalar(
                select(Witness).where(
                    Witness.case_id == case.id,
                    Witness.identifier == identifier,
                )
            )
            if existing is None:
                db.add(
                    Witness(
                        case_id=case.id,
                        identifier=identifier,
                        display_name=display_name,
                    )
                )

        db.commit()

    print("Seed complete.")
    print(f"  operator: {OPERATOR_EMAIL} / {operator_password}")
    print(f"  viewer:   {VIEWER_EMAIL} / {viewer_password}")
    print(f"  case:     {CASE_TITLE}")


if __name__ == "__main__":
    seed()
