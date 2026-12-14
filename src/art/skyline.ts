import { ART } from '../config';
import { int, mulberry32 } from '../utils/random';

/**
 * Where the skyline's buildings, windows and rooftop boxes sit. Seeded, so the skyline is always
 * the same; the Christmas layers (snow on the roofs, string lights) use the same layout so they
 * line up with the buildings exactly.
 */

export const SKYLINE = { width: 1024, height: 440 } as const;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Building extends Rect {
  color: number;
  windows: Array<{ x: number; y: number }>;
  /** Small box on the roof, or null. */
  roof: Rect | null;
}

export function skylineLayout(): Building[] {
  const rng = mulberry32(1234);
  const colors = [ART.buildingA, ART.buildingB, ART.buildingC];
  const out: Building[] = [];
  let x = 0;
  let i = 0;
  while (x < SKYLINE.width) {
    let bw = int(rng, 96, 168);
    if (x + bw > SKYLINE.width - 70) bw = SKYLINE.width - x;
    const bh = int(rng, 170, 400);
    const by = SKYLINE.height - bh;
    const windows: Building['windows'] = [];
    const cols = Math.max(1, Math.floor((bw - 24) / 28));
    const startX = x + (bw - cols * 28 + 14) / 2;
    for (let wy = by + 26; wy < SKYLINE.height - 40; wy += 36) {
      for (let c = 0; c < cols; c++) {
        if (rng() < 0.12) continue;
        windows.push({ x: startX + c * 28, y: wy });
      }
    }
    const roof = rng() < 0.4 && bw > 110 ? { x: x + bw * 0.6, y: by - 26, w: 26, h: 26 } : null;
    out.push({ x, y: by, w: bw, h: bh, color: colors[i % colors.length], windows, roof });
    x += bw;
    i++;
  }
  return out;
}
