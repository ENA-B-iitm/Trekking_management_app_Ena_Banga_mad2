# Trekking Management Application - V2

Local Flask + Vue + Bootstrap + SQLite project for managing treks, staff, users, bookings, reports, caching, and background jobs.

## Run locally

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000

Default admin:

- Email: `admin@tma.local`
- Password: `admin123`

Optional Redis/Celery:

```powershell
celery -A app.celery worker --loglevel=info
celery -A app.celery beat --loglevel=info
```

Set `REDIS_URL` if Redis is not running at `redis://localhost:6379/0`.
