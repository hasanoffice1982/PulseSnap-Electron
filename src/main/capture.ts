import { desktopCapturer, screen } from 'electron';
import sharp from 'sharp';

export const MAX_WIDTH = 1920;

const pad = (n: number) => String(n).padStart(2, '0');
let stampZone: string | undefined;
/** IANA zone from the backend config (e.g. Asia/Dhaka); pill falls back to the machine zone if unset/invalid. */
export function setStampZone(z?: string) { stampZone = z; }

export function formatStamp(d: Date): string {
  if (stampZone) {
    try {
      const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: stampZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d).map((x) => [x.type, x.value]));
      return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
    } catch { /* invalid zone: fall through */ }
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Resize to <=1280 wide, burn a top-right timestamp pill, encode WebP q70. No Cloudinary transforms needed. */
export async function processFrame(input: Buffer, when: Date, maxWidth: number = MAX_WIDTH, quality = 75): Promise<{ webp: Buffer; width: number; height: number }> {
  const resized = await sharp(input).resize({ width: maxWidth, withoutEnlargement: true, kernel: 'lanczos3' }).toBuffer({ resolveWithObject: true });
  const { width, height } = resized.info;
  const text = formatStamp(when);
  const fontSize = Math.round(16 * Math.max(1, width / 1280));
  const pillW = Math.round(text.length * fontSize * 0.62 + 24);
  const pillH = fontSize + 14;
  const margin = 12;
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pillW}" height="${pillH}">
       <rect width="${pillW}" height="${pillH}" rx="${pillH / 2}" fill="rgba(0,0,0,0.6)"/>
       <text x="${pillW / 2}" y="${pillH / 2 + fontSize * 0.35}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="${fontSize}" fill="#fff">${text}</text>
     </svg>`);
  const webp = await sharp(resized.data)
    .composite([{ input: svg, left: Math.max(0, width - pillW - margin), top: margin }])
    .webp({ quality })
    .toBuffer();
  return { webp, width, height };
}

/** Primary display only (v1). */
export async function grabPrimaryScreen(): Promise<Buffer> {
  // Debug only: synthetic frame when the OS denies Screen Recording (never set in production).
  if (process.env.PULSESNAP_FAKE_CAPTURE) {
    const rows = Array.from({ length: 40 }, (_, i) => `<text x="40" y="${50 + i * 28}" font-family="Menlo,monospace" font-size="18" fill="#d4d4d4">synthetic frame line ${i} ${Math.random().toString(36).slice(2)}</text>`).join('');
    return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="1440"><rect width="2560" height="1440" fill="#1e1e1e"/>${rows}</svg>`)).png().toBuffer();
  }
  const d = screen.getPrimaryDisplay();
  const size = { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) };
  // desktopCapturer sometimes returns an empty thumbnail on the first call (warm-up); retry briefly before failing.
  for (let attempt = 0; attempt < 3; attempt++) {
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size });
    const src = sources.find((s) => s.display_id === String(d.id)) || sources[0];
    if (src && !src.thumbnail.isEmpty()) return src.thumbnail.toPNG();
    await new Promise((r) => setTimeout(r, 700));
  }
  throw new Error('Screen capture returned no image (permission?)');
}
