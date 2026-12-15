#!/bin/sh
# Regenerate src/shared-default-texts.ts (offline fallbacks) from the backend's DEFAULT_TEXTS. Run after adding/changing a key.
cd "$(dirname "$0")/../../backend" && .venv/bin/python - <<'PY' > ../desktop/src/shared-default-texts.ts
import os, json, django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings"); django.setup()
from apps.tracker.services.app_texts import DEFAULT_TEXTS
print("// GENERATED from backend apps/tracker/services/app_texts.py (run scripts/gen-default-texts.sh). Offline fallbacks.")
print("export const DEFAULT_TEXTS: Record<string, string> = " + json.dumps({k: v[0] for k, v in DEFAULT_TEXTS.items()}, ensure_ascii=False, indent=2) + ";")
PY
