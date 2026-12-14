'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LIMITS, type Platform, type SampleId } from '@/lib/contracts';
import type { UiMode } from '@/components/coach-result';
import { maskFromCorners, maskFromPercent, maskToPixels, outputSize, type Mask } from '@/lib/redaction';

export type SampleInfo = { id: SampleId; platform: Platform; label: string; note: string };
export const SAMPLES: SampleInfo[] = [
  { id: 'settings-home', platform: 'ios', label: 'Settings home', note: 'Synthetic' },
  { id: 'display-brightness', platform: 'ios', label: 'Display & Brightness', note: 'Synthetic' },
  { id: 'text-size-slider', platform: 'ios', label: 'Text Size slider', note: 'Synthetic' },
  { id: 'home-screen', platform: 'ios', label: 'Home Screen', note: 'Synthetic' },
  { id: 'control-center-flashlight-off', platform: 'ios', label: 'Control Center, flashlight off', note: 'Synthetic' },
  { id: 'control-center-flashlight-on', platform: 'ios', label: 'Control Center, flashlight on', note: 'Synthetic' },
  { id: 'fake-support-warning', platform: 'ios', label: 'Fake support warning', note: 'Synthetic, no real contact details' },
  { id: 'blurry-unrelated', platform: 'ios', label: 'Blurry / unrelated', note: 'Synthetic' },
  { id: 'win-settings-home', platform: 'windows', label: 'Settings home', note: 'Synthetic drawing' },
  { id: 'win-accessibility', platform: 'windows', label: 'Accessibility', note: 'Synthetic drawing' },
  { id: 'win-text-size', platform: 'windows', label: 'Text size page', note: 'Synthetic drawing' },
  { id: 'win-mouse-pointer', platform: 'windows', label: 'Mouse pointer and touch', note: 'Synthetic drawing' },
  { id: 'win-magnifier', platform: 'windows', label: 'Magnifier page', note: 'Synthetic drawing' },
  { id: 'win-magnifier-active', platform: 'windows', label: 'Magnifier running', note: 'Synthetic drawing' },
  { id: 'win-fake-support-popup', platform: 'windows', label: 'Fake support pop-up', note: 'Synthetic, no real contact details' },
  { id: 'win-unrelated', platform: 'windows', label: 'Unrelated / unclear', note: 'Synthetic drawing' },
];

type Source = { el: CanvasImageSource; w: number; h: number };
export type Sanitized = { blob: Blob; sampleId?: SampleId; masks: Mask[] };

const SAMPLE_SCALE = 1.8;
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export function PrivacyShield({
  onAnalyze, busy, mode, platform, actionLabel = 'Use this screenshot', initialFile, onCancel,
}: { onAnalyze: (s: Sanitized) => void; busy: boolean; mode: UiMode; platform: Platform; actionLabel?: string; initialFile?: File; onCancel?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [sampleId, setSampleId] = useState<SampleId | undefined>();
  const [masks, setMasks] = useState<Mask[]>([]);
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [preview, setPreview] = useState<{ blob: Blob; url: string; w: number; h: number } | null>(null);
  const [permission, setPermission] = useState(false);
  const [noSensitive, setNoSensitive] = useState(false);
  const [error, setError] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [fields, setFields] = useState({ left: '10', top: '10', width: '30', height: '10' });
  const urlRef = useRef<string | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const dropPreview = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setPreview(null);
    // Any edit or new image invalidates consent (spec 3).
    setPermission(false);
    setNoSensitive(false);
  }, []);

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  // Draw the editing canvas (masks shown as opaque black, same as the output).
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !source) return;
    const dims = outputSize(source.w, source.h, 720);
    c.width = dims.w; c.height = dims.h;
    const g = c.getContext('2d')!;
    g.drawImage(source.el, 0, 0, dims.w, dims.h);
    g.fillStyle = '#000';
    for (const m of masks) { const p = maskToPixels(m, dims.w, dims.h); g.fillRect(p.x, p.y, p.w, p.h); }
    if (drag) {
      const m = maskFromCorners(drag.x0, drag.y0, drag.x1, drag.y1);
      if (m) { const p = maskToPixels(m, dims.w, dims.h); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(p.x, p.y, p.w, p.h); g.strokeStyle = '#ffd400'; g.lineWidth = 3; g.strokeRect(p.x, p.y, p.w, p.h); }
    }
  }, [source, masks, drag]);

  function load(next: Source, id?: SampleId) {
    dropPreview(); setMasks([]); setError(''); setSampleId(id); setSource(next);
  }

  async function chooseSample(id: SampleId) {
    try {
      const img = new Image();
      img.src = `/samples/${id}.svg`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * SAMPLE_SCALE); c.height = Math.round(img.naturalHeight * SAMPLE_SCALE);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      load({ el: c, w: c.width, h: c.height }, id);
    } catch { setError('Could not load that sample.'); }
  }

  async function chooseFile(file: File | undefined) {
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) { setError('Please choose a PNG or JPEG screenshot.'); return; }
    if (file.size > MAX_UPLOAD_BYTES) { setError('That file is too large. Choose a screenshot under 15 MB.'); return; }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      load({ el: img, w: img.naturalWidth, h: img.naturalHeight });
    } catch { setError('That file could not be read as an image.'); }
    finally { URL.revokeObjectURL(url); }
  }

  // Clipboard paste: Ctrl+V anywhere on this step, or the button (needs the browser's clipboard permission).
  // Bring each new step into view so the volunteer never has to hunt for it below the fold.
  useEffect(() => { if (source) editorRef.current?.scrollIntoView({ block: 'start' }); }, [source]);
  useEffect(() => { if (preview) previewRef.current?.scrollIntoView({ block: 'start' }); }, [preview]);

  const chooseFileRef = useRef(chooseFile);
  useEffect(() => { chooseFileRef.current = chooseFile; });
  const initialRef = useRef(initialFile);
  useEffect(() => { if (initialRef.current) { void chooseFileRef.current(initialRef.current); initialRef.current = undefined; } }, []);
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.kind === 'file' && i.type.startsWith('image/'));
      const f = item?.getAsFile();
      if (f) { e.preventDefault(); void chooseFileRef.current(f); }
    }
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, []);

  async function pasteButton() {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) {
        const type = it.types.find((t) => t.startsWith('image/'));
        if (type) { const blob = await it.getType(type); await chooseFile(new File([blob], 'pasted.png', { type })); return; }
      }
      setError('No picture found on the clipboard. Copy a screenshot first.');
    } catch { setError('The browser did not allow clipboard access. Click on this page and press Ctrl+V instead.'); }
  }

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  }

  function addMask(m: Mask | null) {
    if (!m) { setError('That box is too small or outside the image.'); return; }
    setError(''); dropPreview(); setMasks((prev) => [...prev, m]);
  }

  /** Flatten: draw the original at output size, paint opaque rects over it, and re-encode as a NEW JPEG. */
  async function makePreview() {
    if (!source || preparing) return;
    setPreparing(true);
    try { await buildPreview(source); } finally { setPreparing(false); }
  }

  async function buildPreview(source: Source) {
    const dims = outputSize(source.w, source.h, LIMITS.maxDimension);
    const c = document.createElement('canvas');
    c.width = dims.w; c.height = dims.h;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, dims.w, dims.h);
    g.drawImage(source.el, 0, 0, dims.w, dims.h);
    g.fillStyle = '#000';
    for (const m of masks) { const p = maskToPixels(m, dims.w, dims.h); g.fillRect(p.x, p.y, p.w, p.h); }
    let blob: Blob | null = null;
    for (const q of [0.9, 0.8, 0.7, 0.55]) {
      blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', q));
      if (blob && blob.size <= LIMITS.maxImageBytes) break;
    }
    if (!blob || blob.size > LIMITS.maxImageBytes) { setError('Could not shrink the image under 2 MB. Try cropping it.'); return; }
    dropPreview();
    const url = URL.createObjectURL(blob);
    urlRef.current = url;
    setPreview({ blob, url, w: dims.w, h: dims.h });
  }

  function reset() { dropPreview(); setSource(null); setMasks([]); setSampleId(undefined); setError(''); }

  const sampleOnly = mode === 'fixture' && !sampleId;
  const canAnalyze = !!preview && permission && noSensitive && !busy && !sampleOnly && mode !== 'unavailable';

  return (
    <section aria-labelledby="shield-h" className="space-y-5">
      <div>
        <h2 id="shield-h" className="text-2xl font-bold">Privacy Shield</h2>
        <p className="mt-1 text-muted">Cover anything private <em>before</em> the screenshot leaves this browser. Covered areas are painted over in the picture itself and cannot be recovered.</p>
      </div>

      <fieldset className="card">
        <legend className="px-1 text-lg font-bold">1. Choose a screenshot</legend>
        <div className="space-y-3">
          <div>
            <label htmlFor="file" className="font-bold">Upload a screenshot file</label>
            <input id="file" type="file" accept="image/png,image/jpeg" className="field mt-1" onChange={(e) => { void chooseFile(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          <div>
            <button type="button" className="btn" onClick={() => void pasteButton()}>Paste screenshot from clipboard</button>
            <p className="mt-1 text-sm text-muted">{platform === 'windows' ? 'On Windows: press the Windows key + Shift + S, drag around the window, then press Ctrl+V on this page.' : 'Copy a screenshot, then press Ctrl+V (or Cmd+V) on this page.'}</p>
          </div>
        </div>
        <details className="mt-4" open={mode === 'fixture'}>
          <summary className="min-h-11 cursor-pointer py-2 font-bold text-brand-dark">{mode === 'fixture' ? 'Sample screens (sample mode)' : 'Try a sample screen instead'}</summary>
          <div className="flex flex-wrap gap-2 pt-2" role="group" aria-label="Sample screens">
            {SAMPLES.filter((s) => s.platform === platform).map((s) => (
              <button key={s.id} type="button" className="btn" aria-pressed={sampleId === s.id} onClick={() => chooseSample(s.id)}>
                <span className="text-left">{s.label}<span className="block text-xs font-normal text-muted">{s.note}</span></span>
              </button>
            ))}
          </div>
        </details>
        {mode === 'fixture' && (
          <p className="mt-3 rounded-lg bg-note-soft p-3 text-note">Sample mode is a simulation: the server only answers for the labeled sample screens and never receives images. You can still try uploading and covering a screenshot here, but it will not be analyzed.</p>
        )}
      </fieldset>

      {source && (
        <div ref={editorRef} className="card scroll-mt-4 space-y-4">
          <h3 className="text-lg font-bold">2. Cover private areas</h3>
          <p className="text-muted">Drag on the picture to draw a black box. Prefer the keyboard? Use the form below.</p>
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={`Screenshot editor with ${masks.length} covered area${masks.length === 1 ? '' : 's'}`}
            className="max-h-[520px] w-auto max-w-full touch-none cursor-crosshair rounded-lg border border-line"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const p = pos(e); setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y }); }}
            onPointerMove={(e) => { if (drag) { const p = pos(e); setDrag({ ...drag, x1: p.x, y1: p.y }); } }}
            onPointerUp={() => { if (drag) { addMask(maskFromCorners(drag.x0, drag.y0, drag.x1, drag.y1)); setDrag(null); } }}
            onPointerCancel={() => setDrag(null)}
          />
          <form
            className="grid grid-cols-2 gap-3 sm:grid-cols-5 sm:items-end"
            onSubmit={(e) => { e.preventDefault(); addMask(maskFromPercent(+fields.left, +fields.top, +fields.width, +fields.height)); }}
          >
            {(['left', 'top', 'width', 'height'] as const).map((k) => (
              <div key={k}>
                <label htmlFor={`m-${k}`} className="text-sm font-bold capitalize">{k} (%)</label>
                <input id={`m-${k}`} type="number" min={0} max={100} className="field" value={fields[k]} onChange={(e) => setFields({ ...fields, [k]: e.target.value })} />
              </div>
            ))}
            <button type="submit" className="btn col-span-2 sm:col-span-1">Add box</button>
          </form>
          <div>
            <p className="font-bold" id="mask-list-h">Covered areas ({masks.length})</p>
            {masks.length === 0 ? <p className="text-muted">None yet. If the screenshot shows nothing private, you can continue.</p> : (
              <ul aria-labelledby="mask-list-h" className="mt-1 space-y-1">
                {masks.map((m, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 rounded-lg bg-paper px-3 py-1">
                    <span>Box {i + 1}: {Math.round(m.x * 100)}% from left, {Math.round(m.y * 100)}% from top, {Math.round(m.w * 100)}% wide, {Math.round(m.h * 100)}% tall</span>
                    <button type="button" className="btn min-h-10" onClick={() => { dropPreview(); setMasks(masks.filter((_, j) => j !== i)); }}>Remove<span className="sr-only"> box {i + 1}</span></button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn" disabled={masks.length === 0} onClick={() => { dropPreview(); setMasks([]); }}>Clear all boxes</button>
              <button type="button" className="btn" onClick={reset}>Start over with a different image</button>
            </div>
          </div>
          <div className="rounded-lg border-2 border-note bg-note-soft p-3 text-note">
            <strong>Do not use this screenshot if</strong> it shows a password, a code, payment details, private messages, or any identifier you cannot fully cover. Use a sample screen instead.
          </div>
          <button type="button" className="btn btn-primary" disabled={preparing} onClick={() => void makePreview()}>{preparing ? 'Creating preview…' : '3. Create sanitized preview'}</button>
        </div>
      )}

      {preview && (
        <div ref={previewRef} className="card scroll-mt-4 space-y-4">
          <h3 className="text-lg font-bold">4. Check exactly what will be sent</h3>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview.url} alt="The exact sanitized image that would be sent for analysis" className="max-h-[520px] w-auto max-w-full rounded-lg border border-line" />
          <p className="text-sm text-muted">{preview.w}×{preview.h}px, {(preview.blob.size / 1024).toFixed(0)} KB, re-encoded as a new JPEG (original file and its metadata are not sent).</p>
          <div className="space-y-2">
            <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-6 w-6" checked={permission} onChange={(e) => setPermission(e.target.checked)} />
              <span>I have permission to use this screen. {mode === 'gemini' ? 'I understand this picture will be sent to Google’s Gemini service.' : mode === 'local' ? 'I understand this picture will be analyzed by a model on this computer.' : 'I understand sample mode does not send the picture anywhere.'}</span></label>
            <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-6 w-6" checked={noSensitive} onChange={(e) => setNoSensitive(e.target.checked)} />
              <span>The preview above shows no passwords, codes, payment details, private messages or personal identifiers.</span></label>
          </div>
          <button type="button" className="btn btn-primary" disabled={!canAnalyze} onClick={() => onAnalyze({ blob: preview.blob, sampleId, masks })}>
            {busy ? 'Working…' : actionLabel}
          </button>
          {sampleOnly && <p className="text-note">Sample mode cannot analyze uploaded screenshots. Choose a sample screen to continue.</p>}
        </div>
      )}

      <p role="alert" className="text-stop">{error}</p>
      {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
    </section>
  );
}
