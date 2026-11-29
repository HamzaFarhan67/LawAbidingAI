"""Test configuration: isolated SQLite database, seeded accounts, no network."""

import io
import os
import shutil
import wave

# Must be set before the application (and its cached settings) is imported.
os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = "sqlite:///./var/test.db"
os.environ["SECRET_KEY"] = "test-secret-key-that-is-long-enough-000"
os.environ["MEDIA_ROOT"] = "./var/test_media"
os.environ["MAX_UPLOAD_MB"] = "1"
# Never call paid providers from the test suite, even if .env is configured for live use.
os.environ["PROVIDER_MODE"] = "mock"
os.environ["LLM_PROVIDER"] = "mock"
os.environ["SPEECH_PROVIDER"] = "mock"
os.environ["VISION_PROVIDER"] = "mock"
os.environ["VIDEO_PROVIDER"] = "mock"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import select  # noqa: E402

from app import models  # noqa: E402,F401
from app.core.config import get_settings  # noqa: E402
from app.core.enums import Role  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.db.session import SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models.case import CaseMembership  # noqa: E402
from app.models.user import User  # noqa: E402

OPERATOR = ("operator@example.com", "operator123")
VIEWER = ("viewer@example.com", "viewer123")
OUTSIDER = ("outsider@example.com", "outsider123")


@pytest.fixture(autouse=True)
def reset_database():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    shutil.rmtree(get_settings().media_root_path, ignore_errors=True)

    with SessionLocal() as db:
        db.add_all(
            [
                User(
                    name="Test Operator",
                    email=OPERATOR[0],
                    password_hash=hash_password(OPERATOR[1]),
                    role=Role.OPERATOR.value,
                ),
                User(
                    name="Test Viewer",
                    email=VIEWER[0],
                    password_hash=hash_password(VIEWER[1]),
                    role=Role.VIEWER.value,
                ),
                User(
                    name="Outsider",
                    email=OUTSIDER[0],
                    password_hash=hash_password(OUTSIDER[1]),
                    role=Role.VIEWER.value,
                ),
            ]
        )
        db.commit()

    yield
    shutil.rmtree(get_settings().media_root_path, ignore_errors=True)


@pytest.fixture(scope="session")
def client() -> TestClient:
    return TestClient(app)


def login(client: TestClient, account: tuple[str, str]) -> str:
    response = client.post(
        "/api/auth/login",
        json={"email": account[0], "password": account[1]},
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def create_case(client: TestClient, token: str, title: str = "Test Incident") -> dict:
    response = client.post(
        "/api/cases",
        json={"title": title, "description": "Fictional test case."},
        headers=auth(token),
    )
    assert response.status_code == 201, response.text
    return response.json()


def add_member(case_id: str, email: str, role: str = Role.VIEWER.value) -> None:
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        assert user is not None
        db.add(
            CaseMembership(
                case_id=case_id,
                user_id=user.id,
                role=role,
                permissions={},
            )
        )
        db.commit()


def create_witness(client: TestClient, token: str, case_id: str, name: str | None = None) -> dict:
    response = client.post(
        f"/api/cases/{case_id}/witnesses",
        json={"display_name": name},
        headers=auth(token),
    )
    assert response.status_code == 201, response.text
    return response.json()


def create_testimony(
    client: TestClient,
    token: str,
    witness_id: str,
    transcript: str | None = None,
    *,
    scenario_key: str | None = None,
) -> dict:
    response = client.post(
        f"/api/witnesses/{witness_id}/testimonies",
        json={"transcript": transcript, "scenario_key": scenario_key},
        headers=auth(token),
    )
    assert response.status_code == 201, response.text
    return response.json()


def wav_bytes(seconds: float = 0.1, rate: int = 8000) -> bytes:
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(rate)
        handle.writeframes(b"\x00\x00" * int(rate * seconds))
    return buffer.getvalue()


PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
