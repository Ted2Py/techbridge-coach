/** Browser speech synthesis helpers. Every speak() cancels whatever is playing first, so instructions never overlap or pile up. */
export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

export function speak(text: string, onEnd?: () => void): void {
  if (!speechSupported() || !text.trim()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US'; u.rate = 0.9;
  if (onEnd) { u.onend = onEnd; u.onerror = onEnd; }
  synth.speak(u);
}
export function stopSpeaking(): void { if (speechSupported()) window.speechSynthesis.cancel(); }

/** What is read aloud for one coaching action. */
export const spokenText = (text: string, whereToLook: string | null) => `${text}${whereToLook ? ` Where to look: ${whereToLook}` : ''}`;
