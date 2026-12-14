import { describe, expect, it } from 'vitest';
import { maskFromCorners, maskFromPercent, maskToPixels, outputSize } from '@/lib/redaction';

describe('redaction geometry', () => {
  it('orders and clamps drag corners', () => {
    expect(maskFromCorners(0.8, 0.9, 0.2, 0.1)).toEqual({ x: 0.2, y: 0.1, w: 0.6000000000000001, h: 0.8 });
    expect(maskFromCorners(-1, -1, 2, 2)).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  });
  it('ignores accidental tiny drags', () => expect(maskFromCorners(0.5, 0.5, 0.505, 0.505)).toBeNull());
  it('keyboard percent masks stay inside the image', () => {
    const m = maskFromPercent(90, 90, 50, 50)!;
    expect(m.x + m.w).toBeLessThanOrEqual(1);
    expect(m.y + m.h).toBeLessThanOrEqual(1);
    expect(maskFromPercent(NaN, 0, 10, 10)).toBeNull();
  });
  it('pixel rects round outward so edges are fully covered', () => {
    const p = maskToPixels({ x: 0.1234, y: 0.1, w: 0.2, h: 0.2 }, 1000, 1000);
    expect(p.x).toBe(123);
    expect(p.x + p.w).toBeGreaterThanOrEqual(Math.ceil((0.1234 + 0.2) * 1000));
  });
  it('shrinks to max dimension, never upscales', () => {
    expect(outputSize(3200, 1600, 1600)).toEqual({ w: 1600, h: 800 });
    expect(outputSize(400, 800, 1600)).toEqual({ w: 400, h: 800 });
  });
});
