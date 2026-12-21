# 01 — Backend Spec (Django + DRF + SQLite WAL)

## Layout
```
backend/
  manage.py
  requirements.txt
  config/            settings.py urls.py wsgi.py
  apps/accounts/     auth (token login)
  apps/tracker/      models, serializers, views, admin, services, management/commands
```

## Database (env-selected)
`DB_ENGINE=sqlite` (default, dev) or `mysql` (production on PythonAnywhere): `DB_NAME/DB_USER/DB_PASSWORD/DB_HOST/DB_PORT`, `utf8mb4`, strict mode, `CONN_MAX_AGE=0`. Models/indexes are portable (unique `cloudinary_public_id` 255 chars fits InnoDB utf8mb4 index limit; `TIME_ZONE=UTC` so admin date filters need no MySQL tz tables; `CheckConstraint` needs MySQL ≥8.0.16 / MariaDB ≥10.2).
## SQLite WAL (dev)
In `DATABASES['default']['OPTIONS']`: `{'timeout': 20, 'init_command': "PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=20000; PRAGMA foreign_keys=ON;"}` (Django ≥5.1 supports `init_command`). `transaction_mode: IMMEDIATE` to avoid lock upgrades.

## Models
**TrackerConfig** (singleton, `pk=1`, enforced in `save()`/admin `has_add_permission`):
`capture_mode` (fixed|random, default fixed), `fixed_interval_sec=20`, `random_min_sec=15`, `random_max_sec=45`, `idle_threshold_sec=180`, `retention_days=7`, `consent_version` (str), `updated_at`. Validators: min≥5, random_min<random_max.

**Screenshot**: `user` FK, `captured_at` (UTC, indexed), `work_date` (date), `work_hour` (0–23), `cloudinary_public_id` (unique), `image_url`, `file_size_kb`, `consent_version`, `created_at`.
Indexes: `(user, work_date, work_hour)`, `(captured_at)`. Constraint: `work_hour` 0..23.
`work_date`/`work_hour` are derived server-side from `captured_at` + client-sent tz offset (`tz_offset_min`), not trusted blindly.

## API (all under `/api/`, token auth, JSON)
| Method | Path | Purpose |
|---|---|---|
| POST | `auth/login/` | username+password → token (throttled) |
| GET | `config/` | TrackerConfig for client |
| POST | `uploads/sign/` | returns `{cloud_name, api_key, timestamp, signature, public_id, folder, expires_at}`; valid 1h; signature covers folder `pulsesnap/<user_id>`, timestamp, allowed_formats=webp (one signature reusable for 1h; Cloudinary assigns random public_id) |
| POST | `screenshots/` | single metadata record |
| POST | `screenshots/batch/` | list ≤ 100 records; `bulk_create(ignore_conflicts=True)` in one transaction; idempotent on `cloudinary_public_id` |
| POST | `cron/cleanup/` | header `X-Cron-Token`; runs cleanup |

Validation: public_id must start with the caller's prefix; image_url host must be `res.cloudinary.com`; `captured_at` not > 5 min in future; `file_size_kb` ≤ 500.
Throttles: login 10/min, uploads/sign 30/h/user, batch 120/h/user.

## Hour-by-hour Admin (custom admin view `/admin/tracker/timeline/`)
- Filters: User (select), Date (date input, default today). Query params `?user=&date=`.
- One query: `Screenshot.objects.filter(user, work_date).only(...).order_by('captured_at')`; grouped in Python by `work_hour` into buckets `09:00–10:00`.
- Each bucket = collapsible `<details>` showing count, active minutes, thumbnails grid (Cloudinary URL used as-is; thumbnails via CSS `width`, no transformations).
- **Active time**: sort timestamps; gap between consecutive shots ≤ `idle_threshold_sec` (or 2× interval) counts as active; each shot contributes `min(gap, cap)`; total shown as `Xh Ym` per day and per bucket.
- Lightbox: click thumbnail → full-size overlay with the baked-in top-right timestamp, Esc/click to close, ←/→ navigation. Vanilla JS, no CDN.
- Also standard ModelAdmin for Screenshot (list_select_related, read-only) and TrackerConfig (singleton).

## Cleanup (7-day, batches of 100)
`manage.py cleanup_old_screenshots [--dry-run]`:
1. cutoff = now − `retention_days`.
2. Loop: fetch 100 `(id, public_id)` with `captured_at < cutoff` ordered by id.
3. `cloudinary.api.delete_resources(public_ids)`; on success `Screenshot.objects.filter(id__in=ids).delete()`; on Cloudinary failure keep rows, log, retry next run (exponential backoff on 429).
4. Repeat until empty; print summary. Endpoint calls the same service function. On PythonAnywhere it is run by the Scheduled Task (weekly) (`manage.py cleanup_old_screenshots`).

## Settings essentials
Env-driven (`SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `CLOUDINARY_*`, `CRON_TOKEN`); `SECURE_SSL_REDIRECT`, HSTS, secure cookies in prod; structured logging; `CONN_MAX_AGE=0` for SQLite.

## Branding & texts (server-editable UI)
- Model `AppText(key, value)`; keys and built-in defaults live in `apps/tracker/services/app_texts.py` (`DEFAULT_TEXTS`). Admin: **Branding & texts** (edit value only; "Reset to default" action).
- Validation: plain text only (no HTML tags), non-empty, max 500 chars (consent body 4000).
- `GET /api/config/` returns `texts` (cached 60 s, invalidated on save). `GET /api/texts/` (no auth) returns the same for the sign-in screen.
- Changing `consent_body` bumps `TrackerConfig.consent_version`, so every user must accept again.
- Desktop applies server texts within the 5-minute config refresh (or at next window open) and falls back to bundled English offline. After adding a key run `desktop/scripts/gen-default-texts.sh`.
- **Not editable without a rebuild:** installer file name, macOS/Windows app name in OS lists (Screen Recording list, Dock, Start menu, uninstall list), bundle/app id, app and tray icons, installer wizard text, OS permission dialog wording.

## Query budget (measured with `manage.py measure_queries`)
| Endpoint | Queries |
|---|---|
| GET /api/config/ | 1 (token lookup; payload cached 60 s) |
| POST /api/screenshots/batch/ | 2 (token lookup + one INSERT) |
| Admin screenshot list | 6 (no date_hierarchy / distinct-date scans; 25 rows/page) |
| Timeline (1 user/day) | 6 (index `user, work_date, captured_at`, tuples not model objects) |
Indexes: `(user, work_date, captured_at)`, `(user, captured_at)`, `(work_date)`, `captured_at` (cleanup). Batch throttle 600/h (a 30 s sync is 120/h).
