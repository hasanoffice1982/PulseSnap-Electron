import { signUpload, UploadSignature } from './api';

let cached: UploadSignature | null = null;

async function signature(): Promise<UploadSignature> {
  const now = Math.floor(Date.now() / 1000);
  // Reuse for up to ~55 min (Cloudinary accepts timestamps for 1 h).
  if (cached && now < cached.timestamp + 55 * 60) return cached;
  cached = await signUpload();
  return cached;
}

export interface UploadResult { public_id: string; secure_url: string; bytes: number }

export async function uploadWebp(webp: Buffer): Promise<UploadResult> {
  let sig = await signature();
  for (let attempt = 0; attempt < 2; attempt++) {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(webp)], { type: 'image/webp' }), 'shot.webp');
    form.append('api_key', sig.api_key);
    form.append('timestamp', String(sig.timestamp));
    form.append('signature', sig.signature);
    form.append('folder', sig.folder);
    form.append('allowed_formats', sig.allowed_formats);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloud_name}/image/upload`, {
      method: 'POST', body: form, signal: AbortSignal.timeout(60000),
    });
    if (res.ok) {
      const j: any = await res.json();
      return { public_id: j.public_id, secure_url: j.secure_url, bytes: j.bytes };
    }
    const err: any = await res.json().catch(() => ({}));
    if (attempt === 0 && /signature|timestamp|stale/i.test(err?.error?.message || '')) {
      cached = null; sig = await signature(); continue;   // refresh a stale signature once
    }
    throw new Error(`Cloudinary upload failed: ${res.status} ${err?.error?.message || ''}`);
  }
  throw new Error('unreachable');
}
