'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { speak, speechSupported, stopSpeaking, warmUp } from '@/lib/speech';

/** Reads the written instruction with the browser's built-in speech. The written text always stays on screen. Renders nothing if unsupported. */
export function ReadAloud({ text }: { text: string }) {
  const supported = useSyncExternalStore(() => () => undefined, () => speechSupported(), () => false);
  const [state, setState] = useState<'idle' | 'speaking' | 'done'>('idle');
  const [failed, setFailed] = useState(false);
  const token = useRef(0);
  const owns = useRef(false);
  // New instruction or leaving the screen: stop only speech THIS button started (never the automatic reading of the new instruction).
  useEffect(() => () => { token.current += 1; if (owns.current) { owns.current = false; stopSpeaking(); } }, [text]);
  if (!supported) return null;

  function say() {
    const mine = ++token.current;
    owns.current = true;
    warmUp(); setFailed(false); setState('speaking');
    speak(text, { onEnd: () => { if (mine === token.current) setState('done'); }, onFail: () => { if (mine === token.current) { setFailed(true); setState('done'); } } });
  }
  function stop() { token.current += 1; owns.current = false; stopSpeaking(); setState('done'); }

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Read the instruction aloud">
      {state === 'idle' && <button type="button" className="btn" onClick={say}><span aria-hidden="true">🔊</span> Read aloud</button>}
      {state === 'speaking' && <button type="button" className="btn" onClick={stop}>Stop reading</button>}
      {state !== 'idle' && <button type="button" className="btn" onClick={say}>Repeat</button>}
      <span role="status" className="sr-only">{state === 'speaking' ? 'Reading aloud' : ''}</span>
      {failed && <span role="alert" className="text-sm text-note">Your browser could not play the voice. Please read the instruction on the screen.</span>}
    </div>
  );
}
