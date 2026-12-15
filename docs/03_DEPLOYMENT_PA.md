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

## Monthly PythonAnywhere extend reminder (Telegram)
Free PythonAnywhere web apps expire unless you click **Web → Run until …** (extend) about monthly. This cannot be automated safely (no PA password is stored anywhere), so a GitHub Actions workflow in the **backend** repo (`.github/workflows/pa_reminder.yml`) pings you on Telegram on **day 1 and day 26 of every month** (cron cannot do "every N days"; ≈25 days apart), plus manual `workflow_dispatch`.

Keep SQLite: the free PA plan has no MySQL.

Setup:
1. In Telegram open **@BotFather** → `/newbot` → pick a name and username → copy the **bot token**.
2. Open your new bot and press **Start** (a bot cannot message you before this).
3. Find your **chat id**: send any message to the bot, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser and read `message.chat.id` (or message **@userinfobot**).
4. Backend repo → Settings → Secrets and variables → Actions → add `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.
5. Actions tab → "PythonAnywhere extend reminder" → **Run workflow** to test; you should get the message. Missing secrets fail the run with a clear error; the token is never printed.
