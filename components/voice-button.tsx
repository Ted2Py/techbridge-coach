'use client';

import { useRef, useState, useSyncExternalStore } from 'react';
import { parseCommand, type VoiceCommand } from '@/lib/voice';

type Rec = { lang: string; interimResults: boolean; maxAlternatives: number; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error?: string }) => void) | null; start: () => void; stop: () => void };
const ctor = () => (typeof window === 'undefined' ? undefined : ((window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition));

/**
 * OPTIONAL push-to-talk. One short phrase per press; never always-listening. The microphone is used only between "Start listening" and the end of
 * that phrase. In Chrome and Edge the browser sends the audio to its own online speech service (Google / Microsoft); TechBridge never records or stores it.
 * Buttons and typing always remain available.
 */
export function VoiceButton({ onCommand, textOnly = false }: { onCommand: (c: VoiceCommand) => void; /** Home page: whatever is heard is only offered as TEXT for the learner to review; never treated as a command. */ textOnly?: boolean }) {
  const supported = useSyncExternalStore(() => () => undefined, () => !!ctor(), () => false);
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [error, setError] = useState('');
  const rec = useRef<Rec | null>(null);
  if (!supported) return null;

  function start() {
    const C = ctor()!;
    const r = new C();
    rec.current = r; r.lang = 'en-US'; r.interimResults = false; r.maxAlternatives = 1;
    setError(''); setHeard('');
    r.onresult = (e) => {
      const text = e.results[0]?.[0]?.transcript ?? '';
      const cmd = textOnly ? ({ type: 'ask', text: text.trim() } as VoiceCommand) : parseCommand(text);
      if (cmd.type === 'ask') setHeard(cmd.text); else { setOpen(false); onCommand(cmd); }
    };
    r.onerror = (e) => setError(e.error === 'not-allowed' ? 'The microphone was not allowed. You can use the buttons or type instead.' : 'I could not hear that. You can try again, use the buttons, or type.');
    r.onend = () => setListening(false);
    setListening(true);
    try { r.start(); } catch { setListening(false); setError('Listening could not start. Use the buttons or type instead.'); }
  }
  function cancel() { rec.current?.stop(); setListening(false); setHeard(''); setOpen(false); }

  return (
    <div className={textOnly ? 'contents' : 'space-y-2'}>
      <button type="button" className={textOnly ? 'btn' : 'btn min-h-10 px-3 text-sm'} aria-expanded={open} onClick={() => (open ? cancel() : setOpen(true))}><span aria-hidden="true">🎤</span> Talk</button>
      {open && (
        <div className={`rounded-xl border border-line bg-white p-3 text-sm ${textOnly ? 'w-full basis-full text-left' : ''}`} role="group" aria-label="Talk to TechBridge">
          <p>This uses your microphone only while you talk, one phrase at a time. In Chrome and Edge the browser sends your voice to its own online speech service (Google or Microsoft). TechBridge does not record or keep it. {textOnly ? <>Say what you would like to do. It will appear in the question box so you can read and change it before anything is sent.</> : <>You can say <em>I&apos;m done</em>, <em>I&apos;m stuck</em>, <em>Repeat</em>, or ask a question.</>}</p>
          {!heard && <button type="button" className="btn btn-primary mt-2 min-h-10" disabled={listening} onClick={start}>{listening ? 'Listening…' : 'Start listening'}</button>}
          {heard && (
            <div className="mt-2 space-y-2" role="status">
              <p>I heard: <strong>&ldquo;{heard}&rdquo;</strong></p>
              <div className="flex gap-2"><button type="button" className="btn btn-primary min-h-10" onClick={() => { const t = heard; setHeard(''); setOpen(false); onCommand({ type: 'ask', text: t }); }}>{textOnly ? 'Use this text' : 'Send question'}</button><button type="button" className="btn min-h-10" onClick={cancel}>Cancel</button></div>
            </div>
          )}
          {error && <p role="alert" className="mt-2 text-stop">{error}</p>}
        </div>
      )}
    </div>
  );
}
