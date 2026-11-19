import { CUP, innerHalfWidthAt } from './cupGeometry';

/**
 * Geometry for the live coffee inside the cup. Pure math, no Phaser, so it is unit tested.
 * Coordinates are cup-local (origin at the cup bottom center, y down). The surface stays level
 * with the world while the cup rotates, and the coffee keeps its volume (area) while it moves.
 */

export interface Pt {
  x: number;
  y: number;
}

/** The space inside the cup walls, clockwise from bottom left. */
export function cupInterior(): Pt[] {
  const bottom = CUP.wall;
  const top = CUP.height - 2;
  return [
    { x: -innerHalfWidthAt(bottom), y: -bottom },
    { x: -innerHalfWidthAt(top), y: -top },
    { x: innerHalfWidthAt(top), y: -top },
    { x: innerHalfWidthAt(bottom), y: -bottom },
  ];
}

export function polygonArea(poly: Pt[]): number {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

/** Keeps the part of `poly` where dot(p, n) <= c (Sutherland-Hodgman, one half-plane). */
export function clipHalfPlane(poly: Pt[], n: Pt, c: number): Pt[] {
  const out: Pt[] = [];
  const side = (p: Pt) => p.x * n.x + p.y * n.y - c;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const sa = side(a);
    const sb = side(b);
    if (sa <= 0) out.push(a);
    if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) {
      const t = sa / (sa - sb);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

/** World "up" expressed in the cup frame, for a cup rotated by `angleRad` (clockwise positive). */
export function upInCup(angleRad: number): Pt {
  return { x: -Math.sin(angleRad), y: -Math.cos(angleRad) };
}

export interface CoffeeShape {
  /** Coffee polygon in cup coordinates. Empty when the cup is empty. */
  poly: Pt[];
  /** Up direction (unit) the surface faces, in cup coordinates. */
  up: Pt;
  /** Surface level along `up`: points with dot(p, up) == level are on the surface. */
  level: number;
}

/**
 * Coffee filling `fraction` (0 to 1) of the interior, with its surface perpendicular to world up.
 * `surfaceAngleRad` is the cup rotation minus any slosh lag.
 */
export function coffeeShape(interior: Pt[], surfaceAngleRad: number, fraction: number): CoffeeShape {
  const up = upInCup(surfaceAngleRad);
  const f = Math.min(Math.max(fraction, 0), 1);
  const dots = interior.map((p) => p.x * up.x + p.y * up.y);
  let lo = Math.min(...dots);
  let hi = Math.max(...dots);
  if (f <= 0) return { poly: [], up, level: lo };
  if (f >= 1) return { poly: interior.slice(), up, level: hi };

  const target = polygonArea(interior) * f;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (polygonArea(clipHalfPlane(interior, up, mid)) < target) lo = mid;
    else hi = mid;
  }
  const level = (lo + hi) / 2;
  return { poly: clipHalfPlane(interior, up, level), up, level };
}

/**
 * Adds ripple points along the polygon edges that lie on the surface. `wave(s)` returns the
 * offset along `up` for a point at normalized position s (0 to 1) along the surface.
 * Returns the new polygon and the rippled surface polyline (for drawing the crema line).
 */
export function rippleSurface(
  shape: CoffeeShape,
  wave: (s: number) => number,
  segments = 10,
): { poly: Pt[]; surface: Pt[] } {
  const { poly, up, level } = shape;
  if (poly.length < 3) return { poly, surface: [] };
  const onSurface = (p: Pt) => Math.abs(p.x * up.x + p.y * up.y - level) < 1e-6;
  const out: Pt[] = [];
  let surface: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    out.push(a);
    if (onSurface(a) && onSurface(b)) {
      const line: Pt[] = [a];
      for (let k = 1; k < segments; k++) {
        const s = k / segments;
        const off = wave(s);
        const p = { x: a.x + (b.x - a.x) * s + up.x * off, y: a.y + (b.y - a.y) * s + up.y * off };
        out.push(p);
        line.push(p);
      }
      line.push(b);
      surface = line;
    }
  }
  return { poly: out, surface };
}
