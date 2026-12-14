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

type Opts = {
  fields?: Record<string, string | undefined>;
  /** undefined = no image part. */
  image?: Uint8Array | null;
  type?: string;
  headers?: Record<string, string>;
};

/** Defaults to a fixture-style request: sample label, no image. */
export function makeRequest(opts: Opts = {}): Request {
  const fd = new FormData();
  const base: Record<string, string | undefined> = { platform: 'ios', goal: 'text-size', consent: 'true', sampleId: 'settings-home', ...opts.fields };
  for (const [k, v] of Object.entries(base)) if (v !== undefined && v !== '') fd.set(k, v);
  if (opts.image) fd.set('image', new File([opts.image as BlobPart], 'x.png', { type: opts.type ?? 'image/png' }));
  return new Request('http://localhost:3000/api/analyze', { method: 'POST', body: fd, headers: opts.headers });
}

/** A live-mode request: image, no sample label, same-origin browser headers. */
export function makeLiveRequest(opts: Opts = {}): Request {
  return makeRequest({
    ...opts,
    fields: { sampleId: undefined, ...opts.fields },
    image: opts.image === undefined ? makePng() : opts.image,
    headers: { host: 'localhost:3000', origin: 'http://localhost:3000', 'sec-fetch-site': 'same-origin', ...opts.headers },
  });
}
