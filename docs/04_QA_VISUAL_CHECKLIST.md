# 04 — End-to-End Visual Sign-off Checklist
Tick only after *seeing* it. Code/unit tests never count.

## Django Admin (browser)
- [ ] Login to `/admin/` as superuser works; HTTPS in prod.
- [ ] TrackerConfig singleton editable; invalid values rejected with message.
- [ ] Timeline page: select User + Date → hourly buckets (`09:00–10:00`…) collapsible.
- [ ] Per-day total active time shown (`Xh Ym`) and matches manual count of shots × interval.
- [ ] Lightbox opens on click, shows full-size image with top-right timestamp, Esc closes, arrows navigate.
- [ ] Query count on timeline page is constant (check debug toolbar/log) with 1 vs 500 shots.

## Cloudinary Media Library
- [ ] Uploads appear under `pulsesnap/<user_id>/<date>/`.
- [ ] Image ≤1920px wide (or configured width), WebP, ~90 KB, no transformation usage in dashboard.
- [ ] Timestamp pill visible top-right, readable on light and dark backgrounds.
- [ ] After cleanup run, >7-day assets gone (batches of 100 in logs) and DB rows gone.

## macOS
- [ ] First launch shows consent; no capture before **I Agree** (verify Cloudinary empty).
- [ ] Screen-recording permission guide shown when denied; works after granting.
- [ ] Icon visible in top menu bar; menu shows status, pause, auto-start, quit.
- [ ] Idle ≥ threshold → `Idle (Paused)`; move mouse → resumes immediately.
- [ ] Auto-start ON → reboot/login launches silently and captures; OFF → does not.

## Windows
- [ ] Consent dialog, tray icon visible (or in overflow), same menu as macOS.
- [ ] Idle pause/resume, auto-start ON/OFF (Task Manager → Startup tab reflects it).
- [ ] Offline test: disable network 2 min → status `Offline – queued N` → reconnect → queue drains in batches.

## Security spot checks
- [ ] Unauthenticated API calls → 401; user A cannot see user B's shots.
- [ ] Wrong `X-Cron-Token` → 403. Sign endpoint rejects foreign public_id prefix.
- [ ] No secrets in repo/git history/app bundle.
