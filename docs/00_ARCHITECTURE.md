# 00 — Architecture

## System diagram
```
 Electron client (mac/win)                    Django/DRF on PythonAnywhere          Cloudinary
 ┌──────────────────────────┐                 ┌──────────────────────────┐        ┌───────────┐
 │ main: tray, idle, capture│ 1 GET config ──▶│ /api/config/ (TrackerConfig)│      │           │
 │ pipeline: resize→stamp→  │ 2 POST sign  ──▶│ /api/uploads/sign/       │        │           │
 │          WebP q75        │ 3 upload binary ───────────────────────────────────▶│ image     │
 │ queue (local, retry)     │ 4 POST metadata▶│ /api/screenshots[/batch/]│        │           │
 └──────────────────────────┘                 │ MySQL (prod) / SQLite WAL (dev)  │        └───────────┘
                                              │ /api/cron/cleanup/ ◀── GitHub Actions (weekly)
                                              └──────────────────────────┘
```
Binaries never touch PythonAnywhere. Django stores only metadata.

## Data flow
1. Login (token) → fetch config (cache locally, refresh every 5 min).
2. Capture tick (fixed or random interval) unless idle/paused/no consent.
3. Pipeline: capture → resize max 1920px (configurable) → top-right timestamp pill → WebP q75 (~90 KB).
4. Get signed upload params (valid 1h; client caches and reuses until 5 min before expiry).
5. Upload to Cloudinary (`public_id` = `pulsesnap/<user_id>/<YYYY-MM-DD>/<ts>`), no transformations.
6. Queue metadata; flush every 30 s as batch (or single POST). Offline → persisted queue, retried with exponential backoff.

## Storage math (20 s interval, ~90 KB/shot at 1920 px q75; 1280 px q70 ≈ 48 KB)
- 3/min → 180/h → 8 h day = 1,440 shots ≈ 127 MB/user/day.
- 7-day retention ≈ 0.89 GB/user. Cloudinary free tier (~25 credits ≈ 25 GB storage, viewing bandwidth also counts) ⇒ ~28 users at full 8h/day; plan on ≤ 20.
- Metadata row ≈ 300 B → 1,440 rows/day ≈ 0.4 MB/user/day in the DB (negligible).
- Random mode 15–45 s averages 30 s ⇒ ~2/3 of the above.
- Idle pause reduces real volume further.

## Limits to design around
| Service | Limit | Mitigation |
|---|---|---|
| PythonAnywhere free | 1 web worker, CPU-seconds quota, outbound allowlist, 512 MB disk, no always-on tasks | Direct-to-Cloudinary upload, batch metadata, MySQL, PA scheduled task (weekly) for cleanup (GitHub Actions optional backup) |
| Cloudinary free | storage/bandwidth credits, Admin API ~500 calls/h | Zero transformations, delete in batches of 100 |
| SQLite (dev) / MySQL (prod) | SQLite single writer | WAL + `busy_timeout`; bulk_create for batches; MySQL via env `DB_ENGINE=mysql` |

## Security principles
- Token auth, per-user throttling, users see only own data; admin is superuser only.
- Cloudinary API secret only server-side; sign endpoint restricts folder/public_id prefix.
- Cron endpoint requires constant-time-compared secret token.
- Secrets via env vars only; DEBUG off in prod; HTTPS enforced; Electron: contextIsolation on, nodeIntegration off, sandbox on, strict CSP.
- Consent recorded client-side and sent as `consent_version` on every record.
- No N+1: `select_related`, `bulk_create`, aggregate queries; verify via `assertNumQueries` AND by running the app and checking the query count in logs/admin.
