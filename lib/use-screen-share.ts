'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

/**
 * Optional, local-only screen sharing for people who do not know how to take screenshots.
 * - The stream never leaves the browser: no recording, no uploading, no WebRTC. A single still frame is drawn to a canvas ONLY when the
 *   caller asks (grab), and that frame goes through the Privacy Shield like any screenshot.
 * - Every track is stopped on stop(), when the user stops sharing in the browser's own bar (track "ended"), and on unmount.
 */
export type ShareState = {
  supported: boolean;
  active: boolean;
  stream: MediaStream | null;
  /** Plain-language note about the last start/stop/capture problem. Empty when all is well. */
  message: string;
  /** What the learner chose in the browser's own picker: the entire screen, one window, or one tab. Never chosen by us. */
  surface: 'monitor' | 'window' | 'browser' | null;
  /** `hint` only suggests which tab the browser's picker shows first. It never selects anything. */
  start: (win?: Window, hint?: 'window' | 'monitor') => Promise<boolean>;
  stop: (note?: string) => void;
  /** One still frame, or null (with `message` set). `unchanged`: looks the same as the previous frame. `targetChanged`: the user switched what is shared. */
  grab: () => Promise<Frame | null>;
};
export type Frame = { file: File; unchanged: boolean; targetChanged: boolean };

export const SELF_CAPTURE_MESSAGE = 'You are sharing TechBridge itself, so I cannot see the other program. Press "Stop sharing", then "Share my screen" again and choose the WINDOW of the program you are learning (not this page).';

/** Tiny 24x14 grayscale fingerprint of a frame, for "did anything change since the last picture?" */
function fingerprint(c: HTMLCanvasElement): number[] {
  const s = document.createElement('canvas'); s.width = 24; s.height = 14;
  const g = s.getContext('2d')!; g.drawImage(c, 0, 0, 24, 14);
  const d = g.getImageData(0, 0, 24, 14).data; const out: number[] = [];
  for (let i = 0; i < d.length; i += 4) out.push((d[i]! + d[i + 1]! + d[i + 2]!) / 3);
  return out;
}
export const sameFingerprint = (a: number[] | null, b: number[]) => !!a && a.length === b.length && a.reduce((s, v, i) => s + Math.abs(v - b[i]!), 0) / a.length < 1.5;


export function describeShareError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Screen sharing was not allowed, so nothing was shared. You can try again, or add a screenshot instead.';
  if (name === 'NotFoundError') return 'No screen or window was found to share. You can add a screenshot instead.';
  if (name === 'AbortError') return 'Screen sharing was cancelled. You can try again, or add a screenshot instead.';
  return 'Screen sharing did not start. You can add a screenshot instead.';
}

export function useScreenShare(): ShareState {
  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  /** Bumped by every stop(). A permission answer that arrives after a stop() belongs to a dead session and is discarded. */
  const epoch = useRef(0);
  const labelRef = useRef('');
  const printRef = useRef<number[] | null>(null);
  const supported = useSyncExternalStore(() => () => undefined, () => typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function', () => false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [message, setMessage] = useState('');
  const [surface, setSurface] = useState<ShareState['surface']>(null);

  const stop = useCallback((note = '') => {
    epoch.current += 1;
    printRef.current = null;
    const s = streamRef.current;
    streamRef.current = null;
    s?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    if (videoRef.current) { videoRef.current.pause(); videoRef.current.srcObject = null; videoRef.current = null; }
    setStream(null);
    setSurface(null);
    setMessage(note);
  }, []);

  useEffect(() => () => {
    epoch.current += 1;
    streamRef.current?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    streamRef.current = null;
  }, []);

  const start = useCallback(async (win?: Window, hint?: 'window' | 'monitor') => {
    setMessage('');
    const mine = epoch.current;
    const md = (win ?? window).navigator.mediaDevices;
    if (typeof md?.getDisplayMedia !== 'function') {
      setMessage('This browser cannot share its screen. Please use Chrome or Edge on a computer, or add a screenshot instead.');
      return false;
    }
    if (streamRef.current) return true;
    try {
      // selfBrowserSurface:'exclude' hides this very tab from Chrome's picker so TechBridge cannot capture itself by accident.
      const s = await md.getDisplayMedia({ video: hint ? { displaySurface: hint } : true, audio: false, selfBrowserSurface: 'exclude', surfaceSwitching: 'include', preferCurrentTab: false } as DisplayMediaStreamOptions);
      if (epoch.current !== mine) { s.getTracks().forEach((t) => t.stop()); return false; } // session ended while the permission dialog was open
      const track = s.getVideoTracks()[0];
      if (!track) { s.getTracks().forEach((t) => t.stop()); setMessage('No picture was shared. You can add a screenshot instead.'); return false; }
      track.onended = () => stop('Screen sharing has stopped. Press "Share my screen" to share again, or add a screenshot.');
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.srcObject = s;
      await v.play().catch(() => undefined);
      await new Promise<void>((res) => { if (v.videoWidth > 0) res(); else { v.onloadeddata = () => res(); setTimeout(res, 2000); } });
      if (epoch.current !== mine) { s.getTracks().forEach((t) => { t.onended = null; t.stop(); }); v.srcObject = null; return false; }
      labelRef.current = track.label;
      streamRef.current = s; videoRef.current = v;
      const ds = (track.getSettings() as { displaySurface?: string }).displaySurface;
      setSurface(ds === 'monitor' || ds === 'window' || ds === 'browser' ? ds : null);
      setStream(s);
      return true;
    } catch (e) {
      setMessage(describeShareError(e));
      return false;
    }
  }, [stop]);

  const grab = useCallback(async (): Promise<Frame | null> => {
    const s = streamRef.current, v = videoRef.current;
    const track = s?.getVideoTracks()[0];
    if (!s || !v || !track || track.readyState !== 'live') {
      stop('Screen sharing has stopped. Press "Share my screen" to share again, or add a screenshot.');
      return null;
    }
    if (!v.videoWidth || !v.videoHeight) { setMessage('The shared screen is not ready yet. Please try again in a moment.'); return null; }
    if (/techbridge/i.test(track.label)) { setMessage(SELF_CAPTURE_MESSAGE); return null; }
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, 'image/png'));
    if (!blob) { setMessage('Could not take a picture of the screen. You can add a screenshot instead.'); return null; }
    const fp = fingerprint(c);
    const unchanged = sameFingerprint(printRef.current, fp);
    printRef.current = fp;
    const targetChanged = !!labelRef.current && track.label !== labelRef.current;
    labelRef.current = track.label;
    setMessage('');
    return { file: new File([blob], 'shared-screen.png', { type: 'image/png' }), unchanged, targetChanged };
  }, [stop]);

  return { supported, active: !!stream, stream, surface, message, start, stop, grab };
}
