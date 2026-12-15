import { desktopCapturer, screen } from 'electron';
import sharp from 'sharp';

export const MAX_WIDTH = 1280;

const pad = (n: number) => String(n).padStart(2, '0');
export function formatStamp(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Resize to <=1280 wide, burn a top-right timestamp pill, encode WebP q70. No Cloudinary transforms needed. */
export async function processFrame(input: Buffer, when: Date): Promise<{ webp: Buffer; width: number; height: number }> {
  const resized = await sharp(input).resize({ width: MAX_WIDTH, withoutEnlargement: true, kernel: 'lanczos3' }).toBuffer({ resolveWithObject: true });
  const { width, height } = resized.info;
  const text = formatStamp(when);
  const fontSize = 16;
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
    .webp({ quality: 70 })
    .toBuffer();
  return { webp, width, height };
}

/** Primary display only (v1). */
export async function grabPrimaryScreen(): Promise<Buffer> {
  const d = screen.getPrimaryDisplay();
  const size = { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) };
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size });
  const src = sources.find((s) => s.display_id === String(d.id)) || sources[0];
  if (!src || src.thumbnail.isEmpty()) throw new Error('Screen capture returned no image (permission?)');
  return src.thumbnail.toPNG();
}
