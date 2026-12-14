'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { speak, speechSupported, stopSpeaking } from '@/lib/speech';

/** Reads the written instruction with the browser's built-in speech. The written text always stays on screen. Renders nothing if unsupported. */
export function ReadAloud({ text }: { text: string }) {
  const supported = useSyncExternalStore(() => () => undefined, () => speechSupported(), () => false);
  const [state, setState] = useState<'idle' | 'speaking' | 'done'>('idle');
  const token = useRef(0);
  // New instruction or leaving the screen: stop speaking.
  useEffect(() => () => { token.current += 1; stopSpeaking(); }, [text]);
  if (!supported) return null;

  function say() {
    const mine = ++token.current;
    setState('speaking');
    speak(text, () => { if (mine === token.current) setState('done'); });
  }
  function stop() { token.current += 1; stopSpeaking(); setState('done'); }

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Read the instruction aloud">
      {state === 'idle' && <button type="button" className="btn" onClick={say}><span aria-hidden="true">🔊</span> Read aloud</button>}
      {state === 'speaking' && <button type="button" className="btn" onClick={stop}>Stop reading</button>}
      {state !== 'idle' && <button type="button" className="btn" onClick={say}>Repeat</button>}
      <span role="status" className="sr-only">{state === 'speaking' ? 'Reading aloud' : ''}</span>
    </div>
  );
}
