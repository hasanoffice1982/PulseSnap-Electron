import { BATCH_FLUSH_MS, BATCH_MAX } from './config';
import { ApiError, postBatch } from './api';
import { QueueItem, read, write } from './store';
import { state } from './state';

let timer: NodeJS.Timeout | null = null;
let flushing = false;
let failures = 0;

export function enqueue(item: QueueItem): void {
  const q = [...(read().queue || []), item];
  write({ queue: q });
  state.set({ queued: q.length });
}

export function size(): number { return (read().queue || []).length; }

export async function flush(): Promise<void> {
  if (flushing) return;
  flushing = true;
  try {
    while (size() > 0) {
      const q = read().queue || [];
      const batch = q.slice(0, BATCH_MAX);
      await postBatch(batch);            // server is idempotent on object_key
      const rest = (read().queue || []).slice(batch.length);
      write({ queue: rest });
      state.set({ queued: rest.length, online: true });
      failures = 0;
    }
    state.set({ online: true });
  } catch (e) {
    failures++;
    // 4xx other than auth/429 would never succeed: drop nothing, but surface as offline
    state.set({ online: false, queued: size() });
    console.warn('[queue] flush failed', e instanceof ApiError ? e.status : e);
  } finally {
    flushing = false;
  }
}

/** Every 30 s; after failures back off exponentially (max 5 min) with jitter. */
export function startQueue(): void {
  // Items queued by versions that uploaded to Cloudinary (no object_key) can never be accepted any more: drop them.
  const q = read().queue || [];
  const kept = q.filter((i) => !!i.object_key);
  if (kept.length !== q.length) write({ queue: kept });
  state.set({ queued: size() });
  const tick = async () => {
    await flush();
    const backoff = failures ? Math.min(BATCH_FLUSH_MS * 2 ** failures, 300_000) * (0.75 + Math.random() * 0.5) : BATCH_FLUSH_MS;
    timer = setTimeout(tick, backoff);
  };
  timer = setTimeout(tick, 2000);
}

export function stopQueue(): void { if (timer) clearTimeout(timer); }
