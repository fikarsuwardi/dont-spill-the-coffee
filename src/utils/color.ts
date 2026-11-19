/** Converts a 0xRRGGBB number into a CSS color string like `#rrggbb`. */
export function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

/** Blends two 0xRRGGBB colors, t = 0 gives a, t = 1 gives b. */
export function lerpColor(a: number, b: number, t: number): number {
  const k = Math.min(1, Math.max(0, t));
  const ch = (shift: number) => {
    const x = (a >> shift) & 0xff;
    const y = (b >> shift) & 0xff;
    return Math.round(x + (y - x) * k) << shift;
  };
  return ch(16) | ch(8) | ch(0);
}

/** Converts a 0xRRGGBB number into a CSS `rgba()` string. */
export function rgba(color: number, alpha: number): string {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
