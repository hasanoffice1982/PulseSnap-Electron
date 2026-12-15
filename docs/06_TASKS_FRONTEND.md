# 06 — Electron Tasks (atomic, sequential)
Rule: DONE only after the **Visual Verification Gate** is passed on the real running app (`npm run dev`), not tests alone.

## F1 — Bootstrap
Electron+TS, secure BrowserWindow defaults, preload bridge, single-instance.
**Gate:** `npm run dev` launches; DevTools shows `contextIsolation` true / `require` undefined in renderer.

## F2 — Tray / menu bar
Tray with status line, quit; no force-hide.
**Gate:** icon visible in macOS top menu bar and Windows tray; menu opens; Quit works.

## F3 — Local store + login
Encrypted token (`safeStorage`), login window, API client + config fetch.
**Gate:** log in against local Django; tray shows the config values (interval) fetched; wrong password shows error.

## F4 — Consent + permission
Consent window, `consent_accepted_at`, mac permission guide.
**Gate:** fresh profile shows consent; **Decline** quits; **I Agree** persists; no capture before; mac denied permission shows guide opening System Settings.

## F5 — Capture pipeline
desktopCapturer → resize to configured width (default 1920) → timestamp pill → WebP q75, saved to temp folder first.
**Gate:** open saved file: ≤1920px (or configured width), WebP, ~90 KB, pill top-right readable.

## F6 — Scheduler
Fixed + random modes from config, no overlap.
**Gate:** watch log/tmp folder for 2 min: shots at ~20 s; switch to random in Django Admin → intervals vary 15–45 s.

## F7 — Idle detection
1 s poll, threshold from backend, tray `Idle (Paused)`.
**Gate:** set threshold to 15 s in admin; stop touching machine → tray shows `Idle (Paused)` and captures stop; move mouse → resumes instantly.

## F8 — Signed upload
Sign request, direct Cloudinary upload, cache signature ≤1h.
**Gate:** shot appears in Cloudinary Media Library under correct folder, readable timestamp.

## F9 — Metadata queue + batch sync
Persistent queue, 30 s batch flush, backoff.
**Gate:** rows appear in Django Admin timeline; disable network → `Offline – queued N` → re-enable → queue drains, no duplicates.

## F10 — Auto-start toggle
`setLoginItemSettings` bound to menu checkbox, silent launch.
**Gate:** toggle ON, log out/in (or reboot): app starts in tray with no window and captures; OFF: does not start.

## F11 — Packaging
electron-builder mac dmg / win NSIS.
**Gate:** install built app on macOS and Windows; run full `04_QA_VISUAL_CHECKLIST.md`.

## CI builds (GitHub Actions)
`.github/workflows/build.yml` builds on tag push (`v*`) or manual run: macOS arm64 + x64 (`dmg`, `zip`) and Windows x64 (NSIS `exe`), uploaded as workflow artifacts and, for tags, attached to a GitHub Release. Native runners are used per arch because `sharp` ships per-arch binaries.
- **Backend URL** (not a secret): set repo *variable* `PULSESNAP_API_URL` (Settings → Secrets and variables → Actions → Variables); baked into `dist/build-config.json`. Runtime override: env `PULSESNAP_API_URL`, or `{ "apiUrl": "https://..." }` in the app's `userData/config.json`.
- **Unsigned builds**: macOS Gatekeeper blocks them on first open (right-click → Open, or `xattr -dr com.apple.quarantine /Applications/PulseSnap.app`); proper distribution needs an Apple Developer ID + notarization. Windows SmartScreen shows "unknown publisher" (More info → Run anyway); fix needs a code-signing certificate.
- Release: `git tag v0.1.0 && git push origin v0.1.0`.
