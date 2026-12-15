interface PulseSnapApi {
  getStatus(): Promise<any>;
  onStatus(cb: (s: any) => void): () => void;
  getTexts(): Promise<Record<string, string>>;
  onTextsChanged(cb: () => void): void;
  serverHost(): Promise<string>;
  login(username: string, password: string): Promise<{ ok: boolean; error?: string }>;
  logout(): Promise<void>;
  getConsent(): Promise<{ version: string; accepted: boolean }>;
  acceptConsent(): Promise<void>;
  declineConsent(): Promise<void>;
  openScreenSettings(): Promise<void>;
  recheckPermission(): Promise<string>;
  getSettings(): Promise<{ autostart: boolean; paused: boolean }>;
  setAutostart(v: boolean): Promise<boolean>;
  setPaused(v: boolean): Promise<boolean>;
  getUpdate(): Promise<any>;
  checkUpdate(): Promise<any>;
  applyUpdate(): Promise<void>;
  onUpdate(cb: (u: any) => void): () => void;
  openLogs(): Promise<void>;
  relaunch(): Promise<void>;
  quit(): Promise<void>;
}
interface Window { pulsesnap: PulseSnapApi }
