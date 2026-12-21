# 03 — Deployment (PythonAnywhere; older account with MySQL + 1 scheduled task)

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
`SECRET_KEY`, `DEBUG=False`, `ALLOWED_HOSTS=<user>.pythonanywhere.com`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CRON_TOKEN`, plus DB settings below. Quote values with special characters (`SECRET_KEY='...'`).

## Database: MySQL on PythonAnywhere (older account), SQLite for dev
Production uses the account's MySQL: PA **Databases** tab → set a MySQL password → create database `<user>$pulsesnap`. Put in `backend/.env` (never in chat/git): `DB_ENGINE=mysql`, `DB_NAME=<user>$pulsesnap`, `DB_USER=<user>`, `DB_PASSWORD=...`, `DB_HOST=<user>.mysql.pythonanywhere-services.com`. `mysqlclient` is preinstalled on PA (`requirements-mysql.txt` for other hosts). Settings use `utf8mb4`, `STRICT_TRANS_TABLES`, `CONN_MAX_AGE=0`. Then `python manage.py migrate`. Without `DB_ENGINE`, SQLite WAL is used (local/dev).
**Verify on PA** (MySQL was not available in the dev environment): `migrate` succeeds, `/admin/tracker/timeline/` loads, `POST /api/screenshots/batch/` twice creates no duplicates, `cleanup_old_screenshots --dry-run` runs.

## SQLite WAL (dev default)
Set via Django `init_command` (see 01). Verify: `sqlite3 db.sqlite3 'PRAGMA journal_mode;'` → `wal`. Note `-wal`/`-shm` sidecar files must live on the same local disk (home dir is fine).

## Cleanup cron (GitHub Actions)
`.github/workflows/cleanup.yml`: weekly `cron: '17 3 * * 0'` (Sunday 03:17 UTC) + `workflow_dispatch`; `curl -fsS -X POST -H "X-Cron-Token: $CRON_TOKEN" $BASE_URL/api/cron/cleanup/`. Repo secrets: `CRON_TOKEN`, `BASE_URL`. **Primary on PA: the Scheduled Task (weekly)** (Tasks tab, weekly): `cd ~/pulsesnap/backend && ~/.virtualenvs/ps/bin/python manage.py cleanup_old_screenshots` (reads `.env`; no HTTP token needed). The token endpoint + GitHub Actions workflow stay as an optional backup.

## Deploy updates
`git pull && pip install -r requirements.txt && migrate && collectstatic` → Web tab **Reload**.

## Free-tier cautions
Outbound HTTP only to allowlisted hosts (Cloudinary Admin API is allowlisted); site must be reloaded/visited every 3 months to stay active.

## Monthly PythonAnywhere extend reminder (Telegram)
Free PythonAnywhere web apps expire unless you click **Web → Run until …** (extend) about monthly. This cannot be automated safely (no PA password is stored anywhere), so a GitHub Actions workflow in the **backend** repo (`.github/workflows/pa_reminder.yml`) pings you on Telegram on **day 1 and day 26 of every month** (cron cannot do "every N days"; ≈25 days apart), plus manual `workflow_dispatch`.


Setup:
1. In Telegram open **@BotFather** → `/newbot` → pick a name and username → copy the **bot token**.
2. Open your new bot and press **Start** (a bot cannot message you before this).
3. Find your **chat id**: send any message to the bot, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser and read `message.chat.id` (or message **@userinfobot**).
4. Backend repo → Settings → Secrets and variables → Actions → add `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.
5. Actions tab → "PythonAnywhere extend reminder" → **Run workflow** to test; you should get the message. Missing secrets fail the run with a clear error; the token is never printed.
