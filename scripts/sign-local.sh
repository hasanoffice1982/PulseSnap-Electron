#!/bin/sh
# Ad-hoc sign a locally built PulseSnap.app with a STABLE designated requirement (bundle id only),
# so macOS keeps Screen Recording + keychain grants across rebuilds instead of seeing a new app each time.
set -e
APP="${1:-release/mac-arm64/PulseSnap.app}"
codesign --force --deep --sign - "$APP"
codesign --force --sign - -r='designated => identifier "com.pulsesnap.desktop"' "$APP"
codesign --verify --deep --strict "$APP" && echo "signature valid"
codesign -d -r- "$APP" 2>&1 | grep designated
