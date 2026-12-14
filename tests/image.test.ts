import { describe, expect, it } from 'vitest';
import { hasMetadataMarkers, ImageError, inspectImage } from '@/lib/image';
import { makeJpeg, makePng } from './helpers';

describe('inspectImage', () => {
  it('reads PNG and JPEG dimensions from bytes', () => {
    expect(inspectImage(makePng(300, 600))).toEqual({ mime: 'image/png', width: 300, height: 600 });
    expect(inspectImage(makeJpeg(500, 900))).toEqual({ mime: 'image/jpeg', width: 500, height: 900 });
  });
  it('rejects SVG, GIF and random bytes by content, not name', () => {
    for (const s of ['<svg xmlns="http://www.w3.org/2000/svg"/>', 'GIF89a....', 'hello world']) {
      expect(() => inspectImage(new TextEncoder().encode(s))).toThrow(ImageError);
    }
  });
  it('rejects animated PNG', () => {
    expect(() => inspectImage(makePng(300, 600, ['acTL']))).toThrow(/Animated/);
  });
  it('rejects truncated/corrupt files', () => {
    expect(() => inspectImage(makePng().slice(0, 30))).toThrow(ImageError);
    expect(() => inspectImage(new Uint8Array([0xff, 0xd8, 0xff]))).toThrow(ImageError);
  });
  it('rejects oversize bytes and out-of-range dimensions', () => {
    const big = new Uint8Array(2 * 1024 * 1024 + 1); big.set(makePng());
    expect(() => inspectImage(big)).toThrow(/2 MB/);
    expect(() => inspectImage(makePng(1700, 800))).toThrow(/between/);
    expect(() => inspectImage(makePng(10, 800))).toThrow(/between/);
  });
  it('detects metadata markers', () => {
    expect(hasMetadataMarkers(makePng(300, 600, ['tEXt']))).toBe(true);
    expect(hasMetadataMarkers(makePng())).toBe(false);
  });
});
