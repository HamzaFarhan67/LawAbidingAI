# Alembic migrations

Run from `backend/`:

```powershell
.\.venv\Scripts\Activate.ps1
alembic upgrade head
alembic revision --autogenerate -m "describe change"
```

The database URL is read from `app.core.config` (and therefore `.env`), not from
`alembic.ini`. SQLite uses batch mode so future column changes remain possible.
