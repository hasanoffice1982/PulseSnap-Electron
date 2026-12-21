import { RemoteConfig } from './api';
import { grabPrimaryScreen, processFrame } from './capture';
import { uploadWebp } from './uploader';
import { enqueue } from './queue';
import { read } from './store';
import { state } from './state';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

let config: RemoteConfig | null = null;
let timer: NodeJS.Timeout | null = null;
let inFlight = false;
const SAVE_DIR = process.env.PULSESNAP_SAVE_DIR || '';   // debug: keep local copies

export const setConfig = (c: RemoteConfig) => {
  const changed = !!config && (config.capture_mode !== c.capture_mode || config.fixed_interval_sec !== c.fixed_interval_sec
    || config.random_min_sec !== c.random_min_sec || config.random_max_sec !== c.random_max_sec);
  config = c;
  if (changed && timer) schedule();   // new interval applies now, not after the old timer fires
};
export const getConfig = () => config;

export function nextDelaySec(c: RemoteConfig): number {
  if (c.capture_mode === 'random') {
    return c.random_min_sec + Math.floor(Math.random() * (c.random_max_sec - c.random_min_sec + 1));
  }
  return c.fixed_interval_sec;
}

export async function captureOnce(): Promise<void> {
  // Consent/auth/idle guard: nothing below runs unless the state machine allows capture.
  if (!state.canCapture() || !read().consentAcceptedAt || inFlight) return;
  inFlight = true;
  try {
    const when = new Date();
    const { webp } = await processFrame(await grabPrimaryScreen(), config?.capture_max_width, config?.webp_quality);
    if (SAVE_DIR) {
      fs.mkdirSync(SAVE_DIR, { recursive: true });
      fs.writeFileSync(path.join(SAVE_DIR, `shot-${when.getTime()}.webp`), webp);
    }
    const up = await uploadWebp(webp);
    enqueue({
      captured_at: when.toISOString(),
      cloudinary_public_id: up.public_id,
      image_url: up.secure_url,
      file_size_kb: Math.max(1, Math.round(webp.length / 1024)),
      consent_version: read().consentVersion || '',
      tz_offset_min: -when.getTimezoneOffset(),
    });
    state.set({ lastCapture: when.toISOString() });
    console.log(`[capture] ${(webp.length / 1024).toFixed(1)} KB uploaded ${up.public_id}`);
  } catch (e) {
    console.warn('[capture] failed:', (e as Error).message);
  } finally {
    inFlight = false;
  }
}

function schedule(elapsedMs = 0): void {
  if (timer) clearTimeout(timer);
  const sec = config ? nextDelaySec(config) : 20;
  // The interval is start-to-start: subtract the time the capture + upload just took.
  const waitMs = Math.max(1000, sec * 1000 - elapsedMs);
  timer = setTimeout(async () => { const t0 = Date.now(); await captureOnce(); schedule(Date.now() - t0); }, waitMs);
  console.log(`[scheduler] next capture in ${(waitMs / 1000).toFixed(1)}s (interval ${sec}s)`);
}

export function startScheduler(): void { schedule(); }
/** Called when idle/pause ends: first capture is immediate. */
export function captureNow(): void { void captureOnce(); }
void os;
