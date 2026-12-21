# 05 — Backend Tasks (atomic, sequential)
Rule: a task is DONE only after its **Visual Verification Gate** is passed by actually running the app (`python manage.py runserver`) and looking at it. Always prevent N+1 and apply security best practice.

## B1 — Project bootstrap & WAL
Settings from env, SQLite WAL init_command, DRF + token auth installed, logging.
**Gate:** run server; open `/admin/` login page in browser; run `sqlite3 db.sqlite3 'PRAGMA journal_mode;'` → `wal`.

## B2 — TrackerConfig model + admin
Singleton model, validators, admin with add disabled after first.
**Gate:** in Django Admin create/edit config; submit invalid values and see errors; confirm only one row.

## B3 — Config API
`GET /api/config/` (auth) + login endpoint with throttle.
**Gate:** browser/curl login → token → config JSON matches admin values; change in admin reflected.

## B4 — Screenshot model + admin list
Model, indexes, constraints, read-only admin with `list_select_related`.
**Gate:** seed 20 rows via shell; view admin list; confirm constant query count.

## B5 — Cloudinary sign endpoint
`POST /api/uploads/sign/` with prefix enforcement, 1h expiry, throttle.
**Gate:** call endpoint, then do a real signed upload (curl) of a sample image; image visible in Cloudinary Media Library under the user folder.

## B6 — Metadata endpoints (single + batch)
Validation, idempotent bulk_create, tz derivation of work_date/hour.
**Gate:** POST single + batch of 100 for the uploaded asset(s); rows visible in Admin; repeat POST creates no duplicates.

## B7 — Timeline admin view
Filters, hourly buckets, active-time calc, one query.
**Gate:** open `/admin/tracker/timeline/` with seeded multi-hour data; buckets collapse/expand; totals correct; query count constant.

## B8 — Lightbox
Vanilla JS overlay, keyboard nav.
**Gate:** click thumbnails in browser; image full-size with timestamp; Esc/arrows work.

## B9 — Cleanup command + cron endpoint
Batches of 100, dry-run, token auth.
**Gate:** seed >250 expired rows with real Cloudinary assets; run command; watch logs (100/100/50 batches), assets gone from Media Library and rows gone in Admin; endpoint with wrong token → 403, right token → 200.

## B10 — Hardening
Prod security settings, throttles, permissions audit, `check --deploy`.
**Gate:** run with `DEBUG=False`; confirm 404/500 pages leak nothing; user A can't read user B data (try in browser/curl); `check --deploy` clean.

## B10b — Env-selectable DB (MySQL for production)
`DB_ENGINE=mysql` settings, `requirements-mysql.txt`, docs. **Gate:** SQLite path still runs locally (admin + timeline); on PythonAnywhere run `migrate` against MySQL and re-do B6/B7/B9 gates there.

## B11 — PythonAnywhere deploy
Follow `03_DEPLOYMENT_PA.md`; create MySQL DB, set the Scheduled Task (weekly) for `cleanup_old_screenshots` (GitHub Actions cron optional backup).
**Gate:** live URL admin login in browser; manual `workflow_dispatch` run succeeds and logs show cleanup response.
