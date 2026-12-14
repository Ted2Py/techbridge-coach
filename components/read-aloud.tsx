'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

/** Reads the written instruction with the browser's built-in speech. The written text always stays on screen. Renders nothing if unsupported. */
export function ReadAloud({ text }: { text: string }) {
  const supported = useSyncExternalStore(() => () => undefined, () => 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined', () => false);
  const [state, setState] = useState<'idle' | 'speaking' | 'done'>('idle');
  const token = useRef(0);
  // New instruction or leaving the screen: stop speaking.
  useEffect(() => () => { token.current += 1; if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel(); }, [text]);
  if (!supported) return null;

  function speak() {
    const synth = window.speechSynthesis;
    synth.cancel();
    const mine = ++token.current;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = 0.9;
    u.onend = () => { if (mine === token.current) setState('done'); };
    u.onerror = () => { if (mine === token.current) setState('done'); };
    setState('speaking');
    synth.speak(u);
  }
  function stop() { token.current += 1; window.speechSynthesis.cancel(); setState('done'); }

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Read the instruction aloud">
      {state === 'idle' && <button type="button" className="btn" onClick={speak}><span aria-hidden="true">🔊</span> Read aloud</button>}
      {state === 'speaking' && <button type="button" className="btn" onClick={stop}>Stop reading</button>}
      {state !== 'idle' && <button type="button" className="btn" onClick={speak}>Repeat</button>}
      <span role="status" className="sr-only">{state === 'speaking' ? 'Reading aloud' : ''}</span>
    </div>
  );
}
