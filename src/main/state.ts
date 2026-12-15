import { EventEmitter } from 'events';

export interface AppState {
  authed: boolean;
  consent: boolean;
  permission: 'granted' | 'denied' | 'not-determined' | 'restricted' | 'unknown';
  paused: boolean;
  idle: boolean;
  locked: boolean;
  online: boolean;
  queued: number;
  lastCapture: string | null;
  update: string | null;
}

class Store extends EventEmitter {
  s: AppState = {
    authed: false, consent: false, permission: 'unknown', paused: false,
    idle: false, locked: false, online: true, queued: 0, lastCapture: null, update: null,
  };

  set(patch: Partial<AppState>): void {
    const before = this.label();
    Object.assign(this.s, patch);
    this.emit('data', this.s);
    if (before !== this.label() || 'lastCapture' in patch) this.emit('changed', this.snapshot());
  }

  /** Ordered by what blocks capture first. */
  label(): string {
    const s = this.s;
    if (!s.authed) return 'Signed out';
    if (!s.consent) return 'Waiting for consent';
    if (s.permission !== 'granted' && s.permission !== 'unknown') return 'Screen permission needed';
    if (s.paused) return 'Paused';
    if (s.idle || s.locked) return 'Idle (Paused)';
    if (!s.online && s.queued > 0) return `Offline – queued ${s.queued}`;
    return 'Capturing';
  }

  /** The single guard every capture path must pass (consent first). */
  canCapture(): boolean {
    const s = this.s;
    return s.authed && s.consent && (s.permission === 'granted' || s.permission === 'unknown')
      && !s.paused && !s.idle && !s.locked;
  }

  snapshot() {
    return { ...this.s, label: this.label() };
  }
}

export const state = new Store();
