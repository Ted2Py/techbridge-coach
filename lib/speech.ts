/**
 * Browser speech synthesis, hardened for how Chrome really behaves:
 *  - Speech must be enabled by an explicit click (the caller does that); sticky user activation then allows later automatic speech.
 *  - Voices load asynchronously: an English voice is picked at speak time, and loading is nudged by warmUp().
 *  - cancel() immediately followed by speak() can silently drop the new utterance in Chrome, so we only cancel when something is playing and wait a beat.
 *  - Chrome can garbage-collect an utterance that is still playing and then never fire its events, so a reference is kept.
 *  - If nothing starts within 3 s, or the engine errors, the caller is told (onFail) so the UI can show a visible fallback.
 */
export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

export type SpeakHandlers = { onStart?: () => void; onEnd?: () => void; onFail?: (reason: string) => void };

let current: SpeechSynthesisUtterance | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let watchdog: ReturnType<typeof setTimeout> | undefined;

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices?.() ?? [];
  const en = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  return en.find((v) => v.lang.toLowerCase() === 'en-us' && v.localService) ?? en.find((v) => v.localService) ?? en[0];
}

/** Call from a click handler. Starts voice loading so the first real instruction does not hit an empty voice list. */
export function warmUp(): void {
  if (!speechSupported()) return;
  try { window.speechSynthesis.getVoices?.(); window.speechSynthesis.resume?.(); } catch { /* nudging is best effort */ }
}

export function speak(text: string, h: SpeakHandlers = {}): void {
  if (!speechSupported()) { h.onFail?.('unsupported'); return; }
  if (!text.trim()) return;
  const synth = window.speechSynthesis;
  clearTimeout(timer); clearTimeout(watchdog);
  const busy = synth.speaking || synth.pending;
  if (busy) synth.cancel();
  timer = setTimeout(() => {
    synth.resume?.();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = 0.9;
    const v = pickVoice(); if (v) u.voice = v;
    let started = false;
    u.onstart = () => { started = true; clearTimeout(watchdog); h.onStart?.(); };
    u.onend = () => { clearTimeout(watchdog); h.onEnd?.(); };
    u.onerror = (e) => {
      clearTimeout(watchdog);
      const err = (e as { error?: string }).error ?? 'error';
      if (err === 'canceled' || err === 'interrupted') h.onEnd?.(); else h.onFail?.(err);
    };
    current = u;                                   // keep a reference while it plays
    synth.speak(u);
    watchdog = setTimeout(() => { if (!started && current === u) { synth.cancel(); h.onFail?.('no-start'); } }, 3000);
  }, busy ? 120 : 0);
}

export function stopSpeaking(): void {
  if (!speechSupported()) return;
  clearTimeout(timer); clearTimeout(watchdog);
  current = null;
  window.speechSynthesis.cancel();
}

/** What is read aloud for one coaching action. */
export const spokenText = (text: string, whereToLook: string | null) => `${text}${whereToLook ? ` Where to look: ${whereToLook}` : ''}`;
