import { powerMonitor } from 'electron';
import { getConfig } from './scheduler';
import { captureNow } from './scheduler';
import { state } from './state';

let timer: NodeJS.Timeout | null = null;

export function startIdleWatch(): void {
  powerMonitor.on('lock-screen', () => state.set({ locked: true }));
  powerMonitor.on('suspend', () => state.set({ locked: true }));
  powerMonitor.on('unlock-screen', () => { state.set({ locked: false }); captureNow(); });
  powerMonitor.on('resume', () => state.set({ locked: false }));
  timer = setInterval(() => {
    const threshold = getConfig()?.idle_threshold_sec ?? 180;
    const idle = powerMonitor.getSystemIdleTime() >= threshold;
    if (idle !== state.s.idle) {
      state.set({ idle });
      if (!idle) captureNow();   // resume instantly
      console.log(`[idle] ${idle ? 'IDLE (paused)' : 'active (resumed)'}`);
    }
  }, 1000);
}
export function stopIdleWatch(): void { if (timer) clearInterval(timer); }
