import { API_URL } from './config';
import { getToken } from './store';
import { QueueItem } from './store';

export interface RemoteConfig {
  capture_mode: 'fixed' | 'random';
  fixed_interval_sec: number;
  random_min_sec: number;
  random_max_sec: number;
  idle_threshold_sec: number;
  retention_days: number;
  consent_version: string;
  time_zone?: string;
  capture_max_width?: number;
  webp_quality?: number;
  texts?: Record<string, string>;
}

export interface UploadSignature {
  cloud_name: string; api_key: string; timestamp: number; signature: string;
  folder: string; allowed_formats: string; expires_at: number;
}

export class ApiError extends Error {
  constructor(public status: number, msg: string) { super(msg); }
}

async function call<T>(method: string, p: string, body?: unknown, auth = true): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth) {
    const t = getToken();
    if (!t) throw new ApiError(401, 'Not signed in');
    headers.Authorization = `Token ${t}`;
  }
  const res = await fetch(API_URL + p, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
  if (!res.ok) {
    let detail = res.statusText;
    try { const j: any = await res.json(); detail = j.detail || j.non_field_errors?.[0] || JSON.stringify(j); } catch { /* ignore */ }
    throw new ApiError(res.status, detail);
  }
  return (await res.json()) as T;
}

export const login = (username: string, password: string) =>
  call<{ token: string; user_id: number; username: string }>('POST', '/api/auth/login/', { username, password }, false);
export const getPublicTexts = () => call<{ texts: Record<string, string> }>('GET', '/api/texts/', undefined, false);
export const getConfig = () => call<RemoteConfig>('GET', '/api/config/');
export const signUpload = () => call<UploadSignature>('POST', '/api/uploads/sign/');
export const postBatch = (items: QueueItem[]) => call<{ received: number }>('POST', '/api/screenshots/batch/', items);
