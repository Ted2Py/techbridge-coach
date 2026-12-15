'use client';

import { useEffect, useRef } from 'react';

/** Always-visible sharing indicator with a prominent Stop control. The preview is the local stream only; nothing is sent. */
export function ShareBar({ stream, surface, onStop }: { stream: MediaStream; surface: 'monitor' | 'window' | 'browser' | null; onStop: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = stream; }, [stream]);
  return (
    <div role="status" className="sticky top-2 z-40 mb-5 flex flex-wrap items-center gap-3 rounded-2xl border-2 border-stop bg-white p-3 shadow-lg">
      <span aria-hidden="true" className="relative flex h-4 w-4"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-stop opacity-60 motion-reduce:animate-none" /><span className="relative inline-flex h-4 w-4 rounded-full bg-stop" /></span>
      <video ref={ref} autoPlay muted playsInline aria-hidden="true" className="hidden h-10 w-16 rounded border border-line object-cover sm:block" />
      <p className="min-w-0 flex-1 text-base"><strong>{surface === 'monitor' ? 'You are sharing your entire screen.' : surface === 'window' ? 'You are sharing one window.' : surface === 'browser' ? 'You are sharing one browser tab.' : 'You are sharing your screen.'}</strong> It stays on this computer. A picture is taken only when you ask, and you cover private parts before anything is sent.</p>
      <button type="button" className="btn btn-lg border-stop! bg-stop! text-white!" onClick={onStop}>Stop sharing</button>
    </div>
  );
}
