export function chunk(type: string, data: number[]): number[] {
  const len = data.length;
  return [(len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255, ...[...type].map((c) => c.charCodeAt(0)), ...data, 0, 0, 0, 0];
}
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];

export function makePng(w = 400, h = 800, extra: string[] = []): Uint8Array {
  const ihdr = [...u32(w), ...u32(h), 8, 2, 0, 0, 0];
  const parts = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...chunk('IHDR', ihdr)];
  for (const t of extra) parts.push(...chunk(t, [1, 2, 3]));
  parts.push(...chunk('IDAT', [0, 0, 0]), ...chunk('IEND', []));
  return new Uint8Array(parts);
}

export function makeJpeg(w = 400, h = 800): Uint8Array {
  const sof = [0xff, 0xc0, 0, 17, 8, (h >> 8) & 255, h & 255, (w >> 8) & 255, w & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
  return new Uint8Array([0xff, 0xd8, ...sof, 0xff, 0xd9]);
}

export function makeRequest(opts: { fields?: Record<string, string>; image?: Uint8Array | null; type?: string; headers?: Record<string, string> }): Request {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ goal: 'text-size', consent: 'true', sampleId: 'settings-home', ...opts.fields })) fd.set(k, v);
  if (opts.image !== null) fd.set('image', new File([(opts.image ?? makePng()) as BlobPart], 'x.png', { type: opts.type ?? 'image/png' }));
  return new Request('http://localhost/api/analyze', { method: 'POST', body: fd, headers: opts.headers });
}
