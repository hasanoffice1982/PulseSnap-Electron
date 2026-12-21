import { desktopCapturer, screen } from 'electron';
import sharp from 'sharp';

export const MAX_WIDTH = 1920;

/** Resize to <=maxWidth and encode WebP. Plain screenshot: no overlay (time comes from the stored captured_at); no Cloudinary transforms. */
export async function processFrame(input: Buffer, maxWidth: number = MAX_WIDTH, quality = 75): Promise<{ webp: Buffer; width: number; height: number }> {
  const { data, info } = await sharp(input)
    .resize({ width: maxWidth, withoutEnlargement: true, kernel: 'lanczos3' })
    .webp({ quality })
    .toBuffer({ resolveWithObject: true });
  return { webp: data, width: info.width, height: info.height };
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
