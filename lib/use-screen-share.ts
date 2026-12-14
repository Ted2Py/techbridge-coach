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
  start: () => Promise<boolean>;
  stop: (note?: string) => void;
  grab: () => Promise<File | null>;
};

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
  const supported = useSyncExternalStore(() => () => undefined, () => typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function', () => false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [message, setMessage] = useState('');

  const stop = useCallback((note = '') => {
    const s = streamRef.current;
    streamRef.current = null;
    s?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    if (videoRef.current) { videoRef.current.pause(); videoRef.current.srcObject = null; videoRef.current = null; }
    setStream(null);
    setMessage(note);
  }, []);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    streamRef.current = null;
  }, []);

  const start = useCallback(async () => {
    setMessage('');
    if (typeof navigator === 'undefined' || typeof navigator.mediaDevices?.getDisplayMedia !== 'function') {
      setMessage('This browser cannot share its screen. Please use Chrome or Edge on a computer, or add a screenshot instead.');
      return false;
    }
    if (streamRef.current) return true;
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = s.getVideoTracks()[0];
      if (!track) { s.getTracks().forEach((t) => t.stop()); setMessage('No picture was shared. You can add a screenshot instead.'); return false; }
      track.onended = () => stop('Screen sharing has stopped. Press "Share my screen" to share again, or add a screenshot.');
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.srcObject = s;
      await v.play().catch(() => undefined);
      await new Promise<void>((res) => { if (v.videoWidth > 0) res(); else { v.onloadeddata = () => res(); setTimeout(res, 2000); } });
      streamRef.current = s; videoRef.current = v;
      setStream(s);
      return true;
    } catch (e) {
      setMessage(describeShareError(e));
      return false;
    }
  }, [stop]);

  const grab = useCallback(async (): Promise<File | null> => {
    const s = streamRef.current, v = videoRef.current;
    const track = s?.getVideoTracks()[0];
    if (!s || !v || !track || track.readyState !== 'live') {
      stop('Screen sharing has stopped. Press "Share my screen" to share again, or add a screenshot.');
      return null;
    }
    if (!v.videoWidth || !v.videoHeight) { setMessage('The shared screen is not ready yet. Please try again in a moment.'); return null; }
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, 'image/png'));
    if (!blob) { setMessage('Could not take a picture of the screen. You can add a screenshot instead.'); return null; }
    setMessage('');
    return new File([blob], 'shared-screen.png', { type: 'image/png' });
  }, [stop]);

  return { supported, active: !!stream, stream, message, start, stop, grab };
}
