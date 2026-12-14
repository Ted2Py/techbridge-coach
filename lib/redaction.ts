/** Pure geometry helpers for redaction masks. All coordinates are normalized 0..1 of the image. */
export type Mask = { x: number; y: number; w: number; h: number };

export const MIN_MASK = 0.01;
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Build a mask from two drag corners in any order. Returns null if too small to matter. */
export function maskFromCorners(x0: number, y0: number, x1: number, y1: number): Mask | null {
  const left = clamp01(Math.min(x0, x1));
  const top = clamp01(Math.min(y0, y1));
  const right = clamp01(Math.max(x0, x1));
  const bottom = clamp01(Math.max(y0, y1));
  const m = { x: left, y: top, w: right - left, h: bottom - top };
  return m.w < MIN_MASK || m.h < MIN_MASK ? null : m;
}

/** Keyboard path: percentages (0-100) of left, top, width, height. Clamped to stay inside the image. */
export function maskFromPercent(left: number, top: number, width: number, height: number): Mask | null {
  if (![left, top, width, height].every(Number.isFinite)) return null;
  const x = clamp01(left / 100);
  const y = clamp01(top / 100);
  return maskFromCorners(x, y, clamp01(x + width / 100), clamp01(y + height / 100));
}

/** Output size: shrink so the longest side is at most max; never upscale. */
export function outputSize(w: number, h: number, max: number): { w: number; h: number } {
  const s = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) };
}

export function maskToPixels(m: Mask, w: number, h: number) {
  return { x: Math.floor(m.x * w), y: Math.floor(m.y * h), w: Math.ceil(m.w * w) + 1, h: Math.ceil(m.h * h) + 1 };
}
