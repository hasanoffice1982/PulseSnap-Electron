# 03 — Deployment (PythonAnywhere free tier)

## One-time setup
1. `git clone` repo into `~/pulsesnap`; `mkvirtualenv ps --python=python3.12`; `pip install -r backend/requirements.txt`.
2. Web tab → manual config, source `~/pulsesnap/backend`, virtualenv path set, static `/static/` → `~/pulsesnap/backend/staticfiles`.
3. `python manage.py migrate && collectstatic --noinput && createsuperuser`.

## WSGI file
```python
import os, sys
path = '/home/<USER>/pulsesnap/backend'
if path not in sys.path: sys.path.insert(0, path)
from dotenv import load_dotenv
load_dotenv(os.path.join(path, '.env'))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
from django.core.wsgi import get_wsgi_application
application = get_wsgi_application()
```

## Env vars (`backend/.env`, chmod 600, never committed)
`SECRET_KEY`, `DEBUG=False`, `ALLOWED_HOSTS=<user>.pythonanywhere.com`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CRON_TOKEN`, `DB_PATH` (default `backend/db.sqlite3`).

## SQLite WAL
Set via Django `init_command` (see 01). Verify: `sqlite3 db.sqlite3 'PRAGMA journal_mode;'` → `wal`. Note `-wal`/`-shm` sidecar files must live on the same local disk (home dir is fine).

## Cleanup cron (GitHub Actions)
`.github/workflows/cleanup.yml`: daily `cron: '17 3 * * *'` + `workflow_dispatch`; `curl -fsS -X POST -H "X-Cron-Token: $CRON_TOKEN" $BASE_URL/api/cron/cleanup/`. Repo secrets: `CRON_TOKEN`, `BASE_URL`. Free-tier PA also allows one scheduled task as backup: `python manage.py cleanup_old_screenshots`.

## Deploy updates
`git pull && pip install -r requirements.txt && migrate && collectstatic` → Web tab **Reload**.

## Free-tier cautions
Outbound HTTP only to allowlisted hosts (Cloudinary Admin API is allowlisted); site must be reloaded/visited every 3 months to stay active.
