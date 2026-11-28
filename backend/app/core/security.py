"""Password hashing and JWT access tokens."""

from datetime import timedelta

import bcrypt
import jwt

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.time import utcnow

ALGORITHM = "HS256"
MAX_BCRYPT_BYTES = 72


def _password_bytes(password: str) -> bytes:
    encoded = password.encode("utf-8")
    if len(encoded) > MAX_BCRYPT_BYTES:
        raise AppError(
            422,
            "password_too_long",
            f"Password must be at most {MAX_BCRYPT_BYTES} bytes.",
            field="password",
        )
    return encoded


def hash_password(password: str) -> str:
    return bcrypt.hashpw(_password_bytes(password), bcrypt.gensalt()).decode("ascii")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(_password_bytes(password), password_hash.encode("ascii"))
    except (ValueError, TypeError):
        return False


def create_access_token(user_id: str, role: str) -> str:
    settings = get_settings()
    issued_at = utcnow()
    payload = {
        "sub": user_id,
        "role": role,
        "type": "access",
        "iat": issued_at,
        "exp": issued_at + timedelta(minutes=settings.access_token_minutes),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict:
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.secret_key,
            algorithms=[ALGORITHM],
            options={"require": ["exp", "sub"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise AppError(401, "token_expired", "Your session has expired. Sign in again.") from exc
    except jwt.InvalidTokenError as exc:
        raise AppError(401, "invalid_token", "Invalid authentication token.") from exc

    if payload.get("type") != "access" or not payload.get("sub"):
        raise AppError(401, "invalid_token", "Invalid authentication token.")
    return payload
