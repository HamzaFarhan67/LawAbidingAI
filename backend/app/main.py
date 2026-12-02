"""FastAPI application factory."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import __version__
from app.api.routes import (
    approvals,
    audit,
    auth,
    cases,
    clarification,
    comparisons,
    correlation,
    events,
    health,
    media,
    processing,
    scene,
    testimonies,
    timeline,
    versions,
    video,
    witnesses,
)
from app.core.config import get_settings
from app.core.errors import register_exception_handlers


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    settings.media_root_path.mkdir(parents=True, exist_ok=True)
    if settings.is_sqlite:
        settings.media_root_path.parent.mkdir(parents=True, exist_ok=True)
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=__version__,
        description=(
            "Multi-witness case visualisation and chronological timeline. "
            "Organises accounts; it does not determine what happened."
        ),
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_origin_regex=settings.cors_origin_regex or None,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
    )

    register_exception_handlers(app)
    app.include_router(health.router, prefix=settings.api_prefix)
    for module in (
        auth,
        cases,
        witnesses,
        testimonies,
        media,
        processing,
        clarification,
        scene,
        video,
        events,
        correlation,
        timeline,
        comparisons,
        approvals,
        versions,
        audit,
    ):
        app.include_router(module.router, prefix=settings.api_prefix)

    @app.get("/", include_in_schema=False)
    def root() -> dict[str, str]:
        return {
            "service": settings.app_name,
            "version": __version__,
            "docs": "/docs",
            "health": f"{settings.api_prefix}/health",
        }

    return app


app = create_app()
