import { signUploads, UploadSlot } from './api';

// Presigned PUT URLs come from Django in batches (one sign call covers many captures at a 5 s interval).
const SLOTS_PER_REQUEST = 100;
const EXPIRY_MARGIN_SEC = 120;

let pool: UploadSlot[] = [];
let poolExpiresAt = 0;
let contentType = 'image/webp';

async function takeSlot(): Promise<UploadSlot> {
  const now = Math.floor(Date.now() / 1000);
  if (!pool.length || now > poolExpiresAt - EXPIRY_MARGIN_SEC) {
    const r = await signUploads(SLOTS_PER_REQUEST);
    pool = r.uploads; poolExpiresAt = r.expires_at; contentType = r.content_type;
  }
  return pool.shift()!;
}

export interface UploadResult { object_key: string; bytes: number }

export async function uploadWebp(webp: Buffer): Promise<UploadResult> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const slot = await takeSlot();
    const res = await fetch(slot.url, {
      method: 'PUT', body: new Uint8Array(webp), headers: { 'Content-Type': contentType }, signal: AbortSignal.timeout(60000),
    });
    if (res.ok) return { object_key: slot.object_key, bytes: webp.length };
    // 403 = expired/invalid signature (e.g. clock change): drop the pool and retry once with fresh URLs.
    if (attempt === 0 && res.status === 403) { pool = []; continue; }
    throw new Error(`R2 upload failed: ${res.status}`);
  }
  throw new Error('unreachable');
}
