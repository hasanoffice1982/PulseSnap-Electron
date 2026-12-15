# 02 — Electron Spec (TypeScript)

## Process layout
```
desktop/src/main/      main.ts tray.ts consent.ts capture.ts idle.ts scheduler.ts api.ts queue.ts store.ts ipc.ts
desktop/src/preload/   preload.ts   (contextBridge: whitelisted API only)
desktop/src/renderer/  index.html consent.html settings.html  + ts
```
Security: `contextIsolation:true`, `nodeIntegration:false`, `sandbox:true`, CSP meta, no remote content, single-instance lock, `will-navigate` blocked.

## IPC (typed channels, validated in main)
`consent:get|accept`, `status:get|changed`, `settings:get|set` (autostart, pause), `auth:login|logout`, `app:quit`. Renderer never touches tokens; token stored via `safeStorage`.

## Consent flow
First launch → consent window (what is captured, how often, where stored, retention 7 days, who sees it). Buttons: **I Agree** / **Decline (quit)**. On agree store `{consent_accepted_at, consent_version}` in the local store. **No capture code path runs until consent exists** (guard in scheduler). Re-prompt when backend `consent_version` changes.
macOS: `systemPreferences.getMediaAccessStatus('screen')`; if not `granted`, show guide window with button opening `x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture`, re-check on focus.

## Tray / menu bar (never force-hidden)
- macOS: `Tray` in top menu bar (template image, no `app.dock.hide` of tray; dock icon hidden only via LSUIElement-style `app.dock.hide()` is allowed but tray must be visible). Windows: system tray icon (may sit in overflow; installer note).
- Menu: status line (`Capturing`, `Idle (Paused)`, `Paused`, `Waiting for consent`, `Offline – queued N`), Pause/Resume, Start at login ✓, Last capture time, Open settings, Quit.
- Status updates live on state change.

## Auto-start
Checkbox bound to `app.setLoginItemSettings({ openAtLogin, openAsHidden: true })`; read back with `getLoginItemSettings()` for the checked state. ON → boot launches silently (no window) and starts capturing if consent exists; OFF → nothing on boot.

## Idle detection
`setInterval(1000)` reading `powerMonitor.getSystemIdleTime()`. If `idle >= idle_threshold_sec` (from backend config) → scheduler paused immediately, tray `Idle (Paused)`; when idle drops below threshold → resume instantly (first capture after resume is immediate). Also pause on lock-screen/suspend events.

## Capture scheduler
Fixed: every `fixed_interval_sec`. Random: `rand(min,max)` re-rolled after each shot. Config refreshed every 5 min; changes apply on next tick. No overlapping captures (in-flight guard).

## Pipeline (local, 0 Cloudinary transformations)
1. `desktopCapturer.getSources({types:['screen'], thumbnailSize: native})` → primary display (multi-display: primary only in v1).
2. Resize so width ≤ `capture_max_width` (default 1920, server-configurable 640–2560; aspect kept, `sharp` lanczos3).
3. Timestamp pill top-right, 12 px margin: SVG overlay (rounded rect fill `rgba(0,0,0,0.6)`, white bold 16px text `YYYY-MM-DD HH:mm:ss`) composited by `sharp`.
4. Encode WebP at `webp_quality` (default 75, server-configurable 40–95) → ~90 KB at 1920; log size.
5. Upload (multipart to `https://api.cloudinary.com/v1_1/<cloud>/image/upload` with signed params) → on success push metadata to queue.
6. Queue persisted to disk (JSON/SQLite); batch flush every 30 s (≤100), exponential backoff with jitter; drop nothing on failure.

## Packaging
`electron-builder`: mac dmg (x64+arm64, with `NSScreenCaptureUsageDescription`), win NSIS. Unsigned dev builds acceptable initially.
