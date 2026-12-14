import { LIMITS } from './contracts';

export class ImageError extends Error {
  constructor(public code: 'too_large' | 'unsupported_type' | 'corrupt' | 'animated' | 'bad_dimensions', message: string) {
    super(message);
  }
}

export type ImageInfo = { mime: 'image/png' | 'image/jpeg'; width: number; height: number };

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Reads the real format and size from the bytes themselves (never trusts the declared MIME type). */
export function inspectImage(bytes: Uint8Array): ImageInfo {
  if (bytes.length > LIMITS.maxImageBytes) throw new ImageError('too_large', 'Image is larger than 2 MB.');
  let info: ImageInfo;
  if (PNG_SIG.every((b, i) => bytes[i] === b)) info = inspectPng(bytes);
  else if (bytes[0] === 0xff && bytes[1] === 0xd8) info = inspectJpeg(bytes);
  else throw new ImageError('unsupported_type', 'Only PNG and JPEG images are accepted.');
  const longest = Math.max(info.width, info.height);
  const shortest = Math.min(info.width, info.height);
  if (longest > LIMITS.maxDimension || shortest < LIMITS.minDimension) {
    throw new ImageError('bad_dimensions', `Image must be between ${LIMITS.minDimension}px and ${LIMITS.maxDimension}px.`);
  }
  return info;
}

function inspectPng(b: Uint8Array): ImageInfo {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 33 || String.fromCharCode(b[12]!, b[13]!, b[14]!, b[15]!) !== 'IHDR') throw new ImageError('corrupt', 'Corrupt PNG.');
  const width = dv.getUint32(16);
  const height = dv.getUint32(20);
  // Walk chunks: reject animated PNG (acTL before IDAT) and require an IDAT and IEND.
  let pos = 8;
  let sawIdat = false;
  let sawIend = false;
  while (pos + 8 <= b.length) {
    const len = dv.getUint32(pos);
    const type = String.fromCharCode(b[pos + 4]!, b[pos + 5]!, b[pos + 6]!, b[pos + 7]!);
    if (type === 'acTL') throw new ImageError('animated', 'Animated images are not accepted.');
    if (type === 'IDAT') sawIdat = true;
    if (type === 'IEND') { sawIend = true; break; }
    pos += 12 + len;
  }
  if (!sawIdat || !sawIend) throw new ImageError('corrupt', 'Corrupt PNG.');
  return { mime: 'image/png', width, height };
}

function inspectJpeg(b: Uint8Array): ImageInfo {
  let pos = 2;
  while (pos + 4 <= b.length) {
    if (b[pos] !== 0xff) throw new ImageError('corrupt', 'Corrupt JPEG.');
    const marker = b[pos + 1]!;
    if (marker === 0xff) { pos++; continue; }
    const len = (b[pos + 2]! << 8) | b[pos + 3]!;
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) {
      if (pos + 9 > b.length) break;
      const height = (b[pos + 5]! << 8) | b[pos + 6]!;
      const width = (b[pos + 7]! << 8) | b[pos + 8]!;
      return { mime: 'image/jpeg', width, height };
    }
    pos += 2 + len;
  }
  throw new ImageError('corrupt', 'Corrupt JPEG.');
}

/** True if the bytes contain EXIF/XMP/text metadata markers. Used by tests to confirm re-encoding strips metadata. */
export function hasMetadataMarkers(b: Uint8Array): boolean {
  const text = new TextDecoder('latin1').decode(b);
  return text.includes('Exif') || text.includes('http://ns.adobe.com/xap') || text.includes('tEXt') || text.includes('iTXt') || text.includes('eXIf');
}
