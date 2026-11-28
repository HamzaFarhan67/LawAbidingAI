"""Case schemas."""

from datetime import datetime

from pydantic import Field

from app.schemas.common import APIModel


class CaseCreate(APIModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=4000)


class CaseRead(APIModel):
    id: str
    title: str
    description: str
    status: str
    created_at: datetime
    updated_at: datetime
    witness_count: int = 0
    testimony_count: int = 0
    role: str | None = None
