# syntax=docker/dockerfile:1
#
# Heroku builds this Dockerfile from the repository root because Heroku always
# sets the build context to the directory containing the Dockerfile. It mirrors
# backend/Dockerfile, which docker-compose uses with an explicit repo-root context.

FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

# FFmpeg is required only by the deterministic mock video provider.
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*

COPY --from=ghcr.io/astral-sh/uv:0.10.6 /uv /uvx /bin/

WORKDIR /app/backend

COPY README.md /app/README.md
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev

COPY backend/app ./app
COPY backend/alembic ./alembic
COPY backend/alembic.ini ./

# Local media lives on a writable path. With STORAGE_PROVIDER=s3 (R2) this is
# only used for temporary files during processing.
RUN mkdir -p /data/media \
    && useradd --create-home --uid 10001 appuser \
    && chown -R appuser:appuser /app /data
USER appuser

ENV MEDIA_ROOT=/data/media \
    APP_ENV=production

EXPOSE 8000

CMD ["sh", "-c", "uv run --no-dev alembic upgrade head && uv run --no-dev uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
