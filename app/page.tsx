'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Companion } from '@/components/companion';
import { SpotlightShot } from '@/components/spotlight';
import { ActionCard, ModeBadge, SideCard, type UiMode } from '@/components/coach-result';
import { FinishChoice } from '@/components/finish-choice';
import { Practice } from '@/components/practice';
import type { LessonResult } from '@/lib/lesson';
import { PrivacyShield, type Sanitized } from '@/components/privacy-shield';
import { ShareChoice } from '@/components/share-choice';
import { ShareBar } from '@/components/share-bar';
import { SkillCardView } from '@/components/skill-card';
import { TeachBack, type Outcome } from '@/components/teach-back';
import { PLATFORM_LABELS, type CoachResult, type Platform } from '@/lib/contracts';
import { actionOf, buildSessionCard, contextFor, historyFor, lessonPractice, practiceItems, type Mark, type Turn } from '@/lib/session';
import { overlapsMask } from '@/lib/spotlight';
import { VoiceButton } from '@/components/voice-button';
import type { VoiceCommand } from '@/lib/voice';
import { speak, speechSupported, spokenText, stopSpeaking, warmUp, type SpeakHandlers } from '@/lib/speech';
import { useScreenShare } from '@/lib/use-screen-share';
import type { Mask } from '@/lib/redaction';
import { GENERAL_TIPS, suggestAssistance } from '@/lib/skill';

type View = 'home' | 'workspace' | 'choice' | 'practice' | 'confirm' | 'card';
type Shot = { blob: Blob; url: string; sampleId?: string; masks: Mask[] };
type PanelState = { purpose: 'attach' | 'next' | 'replace'; file?: File; note?: string } | null;
type PlatformChoice = 'auto' | Platform;

const SUGGESTIONS = [
  'Make the text on my screen bigger',
  'Print a document',
  'Join a video meeting',
  'Connect to Wi-Fi',
  'Attach a photo to an email',
  'Find a file I saved',
];

const Logo = () => (
  <svg aria-hidden="true" width="40" height="40" viewBox="0 0 44 44"><rect width="44" height="44" rx="12" fill="#0e5a63" /><path d="M7 29c5-10 25-10 30 0" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" /><path d="M13 29v-6M22 29v-9M31 29v-6" stroke="#ffd36b" strokeWidth="3.5" strokeLinecap="round" /></svg>
);
const ScreenIcon = () => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M8 20h8M12 16v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
);
const ImageIcon = () => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="9" cy="10" r="1.8" fill="currentColor" /><path d="M4 18l5-5 4 4 3-3 4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
);

export default function Home() {
  const [view, setView] = useState<View>('home');
  const [mode, setMode] = useState<UiMode>(null);
  const [platform, setPlatform] = useState<PlatformChoice>('auto');
  const [question, setQuestion] = useState('');
  const [followup, setFollowup] = useState('');
  const [shot, setShot] = useState<Shot | null>(null);
  const [panel, setPanel] = useState<PanelState>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [hintShown, setHintShown] = useState<Record<number, boolean>>({});
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState('');
  const [codeOk, setCodeOk] = useState(true);
  const [codeError, setCodeError] = useState('');
  const authHeaders = (): Record<string, string> => (needsCode ? { 'x-access-code': code } : {});
  async function unlock() {
    setCodeError('');
    const r = await fetch('/api/unlock', { method: 'POST', headers: { 'x-access-code': code } }).catch(() => null);
    if (r?.ok) { sessionStorage.setItem('tb-code', code); setCodeOk(true); } else setCodeError('That code did not work.');
  }
  const [lesson, setLesson] = useState<LessonResult | null>(null);
  const [lessonLoading, setLessonLoading] = useState(false);
  const lessonTok = useRef(0);
  const [hintLevels, setHintLevels] = useState<number[]>([]);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [learnerName, setLearnerName] = useState('');
  const [formError, setFormError] = useState('');
  const headingRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  const epoch = useRef(0);
  const inflight = useRef<AbortController | null>(null);
  const turnId = useRef(0);
  const share = useScreenShare();
  // Consent is given ONCE per sharing session (tied to the stream, or to 'no stream' for uploads). A new stream, a stop, or a changed target clears it.
  const [consent, setConsent] = useState<{ stream: MediaStream | null } | null>(null);
  const [sharePrompt, setSharePrompt] = useState<'attach' | 'next' | 'replace' | null>(null);
  const lastHint = useRef<'window' | 'monitor'>('window');
  const [pip, setPip] = useState<Window | null>(null);
  const [autoRead, setAutoRead] = useState(false);
  const [speechIssue, setSpeechIssue] = useState('');
  const speechHandlers: SpeakHandlers = { onStart: () => setSpeechIssue(''), onFail: () => setSpeechIssue('Your browser could not play the voice. Please read the instruction on the screen.') };
  /** Turning spoken instructions on is an explicit click: it primes the voices and (if there is nothing to read yet) confirms with a short phrase. */
  function toggleAutoRead(on: boolean) {
    setAutoRead(on); setSpeechIssue('');
    if (!on) { stopSpeaking(); return; }
    warmUp();
    if (!lastActionRef.current) speak('Spoken instructions are on.', speechHandlers);
  }
  const [showTarget, setShowTarget] = useState(true);
  const urls = useRef<string[]>([]);
  const pipSupported = useSyncExternalStore(() => () => undefined, () => 'documentPictureInPicture' in window, () => false);
  const canSpeak = useSyncExternalStore(() => () => undefined, () => speechSupported(), () => false);

  useEffect(() => {
    fetch('/api/mode').then((r) => r.json()).then((d: { mode: UiMode; needsCode?: boolean }) => { setMode(d.mode); if (d.needsCode) { setNeedsCode(true); setCode(sessionStorage.getItem('tb-code') ?? ''); setCodeOk(!!sessionStorage.getItem('tb-code')); } }).catch(() => setMode('unavailable'));
  }, []);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    headingRef.current?.focus();
  }, [view]);
  // The sanitized screenshot lives only in this tab's memory; free it when replaced or on unmount.
  // Every picture of the session (answers keep theirs so the pointer is drawn on the right one) is freed when the session ends.
  useEffect(() => () => { urls.current.forEach((u) => URL.revokeObjectURL(u)); }, []);

  // Ctrl+V of an image anywhere on Home or the workspace opens the Privacy Shield with that image.
  useEffect(() => {
    if (panel || (view !== 'home' && view !== 'workspace')) return;
    function onPaste(e: ClipboardEvent) {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.kind === 'file' && i.type.startsWith('image/'));
      const f = item?.getAsFile();
      if (f) { e.preventDefault(); setPanel({ purpose: view === 'home' ? 'attach' : 'replace', file: f }); }
    }
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [panel, view]);
  useEffect(() => {
    if (!panel) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanel(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [panel]);

  function invalidate() {
    epoch.current += 1;
    inflight.current?.abort();
    inflight.current = null;
    setBusy(false);
  }
  /** Take ONE still frame from the shared screen and open the Privacy Shield with it. Starts sharing first if needed (one browser dialog). */
  async function captureInto(purpose: 'attach' | 'next' | 'replace', win?: Window, hint?: 'window' | 'monitor') {
    setFormError('');
    const mine = epoch.current;
    if (hint) lastHint.current = hint;
    if (!share.active && !(await share.start(win, hint ?? lastHint.current))) { if (purpose !== 'attach' && mine === epoch.current) setPanel({ purpose }); return; }
    if (mine !== epoch.current) return; // the session ended while a dialog was open
    const f = await share.grab();
    if (mine !== epoch.current) return;
    if (f?.targetChanged) setConsent(null);   // a different window or screen: ask for consent again
    const note = f?.unchanged ? 'This picture looks the same as your last one. If you just did the step, wait a moment and take a new picture. If nothing should have changed, you can continue.'
      : f?.targetChanged ? 'You changed what you are sharing. Check that this picture shows the program you are learning.' : '';
    setPanel(f ? { purpose, file: f.file, note } : purpose === 'attach' ? null : { purpose });
  }

  function markDone() {
    setLastMark('done');
    if (share.active) void captureInto('next', pip ?? undefined); else setPanel({ purpose: 'next', note: 'You are not sharing your screen. Add a screenshot of what you see now.' });
  }
  function onVoice(c: VoiceCommand) {
    if (c.type === 'done') { if (last && lastAction && last.mark === 'pending') markDone(); }
    else if (c.type === 'stuck') { if (last && lastAction) markStuck(); }
    else if (c.type === 'repeat') speak(latestSpoken.current, speechHandlers);
    else if (c.type === 'ask') void send(c.text);
  }
  function markStuck() { const t = setLastMark('unsure'); void send('I could not do that step. Please try a simpler way.', { turnsNow: t }); }

  async function openCompanion() {
    const api = (window as unknown as { documentPictureInPicture?: { requestWindow: (o: { width: number; height: number }) => Promise<Window> } }).documentPictureInPicture;
    if (!api) return;
    try {
      const w = await api.requestWindow({ width: 340, height: 420 });
      for (const sheet of [...document.styleSheets]) {
        try { const st = w.document.createElement('style'); st.textContent = [...sheet.cssRules].map((r) => r.cssText).join('\n'); w.document.head.appendChild(st); }
        catch { if (sheet.href) { const l = w.document.createElement('link'); l.rel = 'stylesheet'; l.href = sheet.href; w.document.head.appendChild(l); } }
      }
      w.document.documentElement.className = document.documentElement.className;
      w.document.body.className = document.body.className;
      w.document.title = 'TechBridge Companion';
      w.addEventListener('pagehide', () => setPip(null));
      setPip(w);
    } catch { setFormError('The floating window could not open. You can keep using this page.'); }
  }
  function closeCompanion() { pip?.close(); setPip(null); }

  function newSession() {
    share.stop(); setConsent(null); setSharePrompt(null);
    closeCompanion(); stopSpeaking(); lessonTok.current += 1; setLesson(null); setLessonLoading(false);
    urls.current.forEach((u) => URL.revokeObjectURL(u)); urls.current = [];
    invalidate();
    setView('home'); setQuestion(''); setFollowup(''); setShot(null); setPanel(null); setTurns([]); setHintShown({}); setHintLevels([]); setOutcome(null); setFormError('');
  }

  async function send(ask: string, opts: { shot?: Shot | null; turnsNow?: Turn[] } = {}) {
    const useShot = opts.shot === undefined ? shot : opts.shot;
    const turnsNow = opts.turnsNow ?? turns;
    setFormError('');
    if (mode === 'fixture' && !useShot?.sampleId) { setFormError('Sample mode needs a sample screen. Add a screenshot, then choose one of the sample screens.'); return; }
    invalidate();
    stopSpeaking();
    const mine = epoch.current;
    const ctl = new AbortController();
    inflight.current = ctl;
    setBusy(true); setView('workspace');
    const fd = new FormData();
    fd.set('platform', platform);
    fd.set('question', ask);
    fd.set('goal', turnsNow[0]?.ask ?? ask);
    fd.set('history', JSON.stringify(historyFor(turnsNow)));
    fd.set('context', JSON.stringify(contextFor(turnsNow)));
    fd.set('consent', 'true');
    if (useShot) {
      if (mode === 'fixture') fd.set('sampleId', useShot.sampleId!);
      else fd.set('image', new File([useShot.blob], 'screen.jpg', { type: useShot.blob.type || 'image/jpeg' }));
    }
    const errMode = mode === 'local' || mode === 'gemini' ? mode : 'fixture';
    let r: CoachResult;
    try {
      const res = await fetch('/api/coach', { method: 'POST', headers: authHeaders(), body: fd, signal: ctl.signal });
      const data = (await res.json()) as CoachResult | { kind: 'invalid'; message: string };
      r = data.kind === 'invalid' ? { kind: 'error', mode: errMode, message: data.message } : data;
    } catch {
      r = { kind: 'error', mode: errMode, message: 'Could not reach the server. Check your connection and try again.' };
    }
    if (mine !== epoch.current) return; // the user started over or moved on: drop this stale answer
    inflight.current = null;
    turnId.current += 1;
    setTurns([...turnsNow, { id: turnId.current, ask, result: r, mark: 'pending', hasShot: !!useShot, shotUrl: useShot?.url, masks: useShot?.masks }]);
    setBusy(false);
  }

  function setLastMark(mark: Mark): Turn[] {
    const next = turns.map((t, i) => (i === turns.length - 1 ? { ...t, mark } : t));
    setTurns(next);
    return next;
  }

  function onShield(s: Sanitized) {
    const p = panel;
    setPanel(null);
    setConsent({ stream: share.stream });
    const next: Shot = { blob: s.blob, url: URL.createObjectURL(s.blob), sampleId: s.sampleId, masks: s.masks };
    urls.current.push(next.url);
    setShot(next);
    if (!p || p.purpose === 'attach') return;
    const ask = p.purpose === 'next' ? 'I did that step. What should I do next?' : (followup.trim() || 'Here is my updated screen. What should I do next?');
    setFollowup('');
    void send(ask, { shot: next });
  }

  function finish() {
    share.stop();
    closeCompanion(); stopSpeaking();
    invalidate();
    const items = practiceItems(turns);
    if (!items.length) { setView('confirm'); return; }
    setView('choice'); setLesson(null); setLessonLoading(true);
    const tok = ++lessonTok.current;
    const body = { goal: (turns[0]?.ask ?? title).slice(0, 500), context: contextFor(turns), steps: items.map((x) => x.answer.slice(0, 260)) };
    fetch('/api/lesson', { method: 'POST', headers: { 'content-type': 'application/json', ...authHeaders() }, body: JSON.stringify(body) })
      .then((r) => r.json())
      .then((d: LessonResult | { kind: 'invalid' }) => { if (tok === lessonTok.current) setLesson(d.kind === 'lesson' ? d : null); })
      .catch(() => { if (tok === lessonTok.current) setLesson(null); })
      .finally(() => { if (tok === lessonTok.current) setLessonLoading(false); });
  }

  const last = turns[turns.length - 1];
  const lastAction = last ? actionOf(last.result) : null;
  // The AI pointer is shown only on the picture it was made for, while that answer is current, never when covered areas overlap it.
  const spotTarget = (() => {
    if (busy || !last || !shot || last.mark !== 'pending' || last.shotUrl !== shot.url) return undefined;
    const r = last.result;
    if ((r.kind !== 'adaptive' && r.kind !== 'guide') || !r.target) return undefined;
    if (last.masks && overlapsMask(r.target.box, last.masks)) return undefined;
    return r.target;
  })();
  const speakKey = autoRead && lastAction && !busy && last ? last.id : null;
  const latestSpoken = useRef('');
  const spokenNow = lastAction ? spokenText(lastAction.text, lastAction.whereToLook) : '';
  useEffect(() => { latestSpoken.current = spokenNow; }, [spokenNow]);
  const lastActionRef = useRef(false);
  useEffect(() => { lastActionRef.current = !!lastAction; }, [lastAction]);
  useEffect(() => { if (speakKey !== null) speak(spokenNow, speechHandlers); }, [speakKey]); // eslint-disable-line react-hooks/exhaustive-deps -- speak each NEW instruction once, not on every text change
  const detected: Platform = (last && 'platform' in last.result && last.result.platform) || (platform !== 'auto' ? platform : 'windows');
  const title = (() => {
    const r = [...turns].reverse().find((t) => t.result.kind === 'adaptive' || t.result.kind === 'guide');
    const g = r && 'goalUnderstanding' in r.result ? r.result.goalUnderstanding : undefined;
    return (g || turns[0]?.ask || question).replace(/\.$/, '');
  })();
  const card = buildSessionCard({
    turns, title, platform: detected, platformLabel: PLATFORM_LABELS[detected],
    assistance: outcome === 'Independent' ? 'Independent' : outcome === 'With a hint' ? 'With hints' : outcome === 'Needs more practice' ? 'Needs more practice' : 'Not assessed',
    date: new Date().toISOString().slice(0, 10), learnerName, tips: GENERAL_TIPS[detected],
  });

  return (
    <div className="mx-auto max-w-6xl px-5 pb-16 pt-5 sm:px-8">
      {share.stream && <ShareBar stream={share.stream} surface={share.surface} onStop={() => share.stop('Sharing stopped. Nothing more will be captured.')} />}
      {share.message && <p role="status" className="mb-4 rounded-2xl border-2 border-note bg-note-soft px-4 py-3 text-base">{share.message}</p>}
      <header className="flex flex-wrap items-center justify-between gap-3 pb-6">
        <button type="button" className="flex items-center gap-3 rounded-xl" onClick={newSession} aria-label="TechBridge Coach, start over">
          <Logo /><span className="text-xl font-bold tracking-tight text-brand-dark">TechBridge Coach</span>
        </button>
        <div className="flex items-center gap-3">
          <ModeBadge mode={mode} />
          {view !== 'home' && <button type="button" className="btn" onClick={newSession}>New session</button>}
        </div>
      </header>

      <main id="main">
        <div ref={headingRef} tabIndex={-1} className="sr-only" aria-live="polite">
          {view === 'home' && 'Home. Ask for help with a technology task.'}{view === 'workspace' && (busy ? 'Looking at your screen' : 'Coaching result ready')}{view === 'choice' && 'You finished. Choose what to do next'}{view === 'practice' && 'Practice'}{view === 'confirm' && 'Confirm how it went'}{view === 'card' && 'Your skill card'}
        </div>

        {needsCode && !codeOk && (
          <section aria-labelledby="code-h" className="surface mx-auto mt-10 max-w-md space-y-3 p-6">
            <h1 id="code-h" className="text-2xl font-bold">Enter the access code</h1>
            <p className="text-muted">This site is private. Enter the code you were given to use live coaching.</p>
            <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void unlock(); }}>
              <label htmlFor="code" className="sr-only">Access code</label>
              <input id="code" type="password" autoComplete="off" className="field min-w-0 flex-1" value={code} onChange={(e) => setCode(e.target.value)} />
              <button type="submit" className="btn btn-primary">Continue</button>
            </form>
            {codeError && <p role="alert" className="text-stop">{codeError}</p>}
          </section>
        )}

        {(!needsCode || codeOk) && view === 'home' && (
          <section aria-labelledby="hero-h" className="mx-auto max-w-3xl pt-6 text-center sm:pt-12">
            <h1 id="hero-h" className="text-4xl font-bold leading-tight tracking-tight text-brand-dark sm:text-6xl">Learn it once.<br />Do it yourself next time.</h1>
            <p className="mx-auto mt-5 max-w-2xl text-xl text-muted">Tell TechBridge what you are trying to do and show it your screen. It guides you one small step at a time, then helps you practice until you can do it on your own.</p>

            <form
              className="surface mt-10 p-4 text-left sm:p-6"
              onSubmit={(e) => { e.preventDefault(); if (!question.trim()) { setFormError('Tell me what you would like help with.'); return; } void send(question.trim()); }}
            >
              <label htmlFor="q" className="sr-only">What do you want to do?</label>
              <textarea
                id="q" rows={3} maxLength={500} value={question} onChange={(e) => setQuestion(e.target.value)}
                placeholder="What would you like to do? For example: “I can’t read the small words on my screen.”"
                className="w-full resize-none rounded-2xl border-0 bg-transparent p-2 text-xl placeholder:text-muted focus:outline-none"
              />
              <div className="mt-2 space-y-4 border-t border-line pt-4">
                <div className="flex flex-wrap items-center gap-3">
                  {shot ? (
                    <div className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={shot.url} alt="Your screenshot, ready to send" className="h-12 w-20 rounded-lg border border-line object-cover" />
                      <button type="button" className="btn btn-ghost min-h-11 underline" onClick={() => setShot(null)}>Remove</button>
                    </div>
                  ) : (
                    <>
                      <button type="button" className="btn btn-primary" disabled={!share.supported} onClick={() => setSharePrompt('attach')}><ScreenIcon /> Share my screen</button>
                      <button type="button" className="btn" onClick={() => setPanel({ purpose: 'attach' })}><ImageIcon /> Add a screenshot</button>
                    </>
                  )}
                  <VoiceButton textOnly onCommand={(c) => { if (c.type === 'ask') { setQuestion((q) => (q.trim() ? `${q.trim()} ${c.text}` : c.text).slice(0, 500)); setFormError(''); } }} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div role="group" aria-label="Device" className="inline-flex rounded-xl border-2 border-line bg-paper p-1">
                    {([['auto', 'Detect'], ['windows', 'Windows'], ['ios', 'iPhone']] as const).map(([v, l]) => (
                      <label key={v} className={`min-h-10 cursor-pointer rounded-lg px-3 py-1.5 font-bold has-[:focus-visible]:outline-2 ${platform === v ? 'bg-brand text-white' : 'text-ink'}`}>
                        <input type="radio" name="device" className="sr-only" checked={platform === v} onChange={() => setPlatform(v)} />{l}
                      </label>
                    ))}
                  </div>
                  <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>Get help</button>
                </div>
              </div>
              {formError && <p role="alert" className="mt-3 text-stop">{formError}</p>}
            </form>
            <p id="sensitive-note" className="mx-auto mt-4 max-w-2xl rounded-2xl border-2 border-note bg-note-soft px-4 py-3 text-left text-base">
              <strong>Never type or show sensitive information.</strong> No passwords, codes, card or bank numbers, ID numbers, or private messages, in your question or in a screenshot. Cover anything private first. TechBridge will stop if it sees something like that.
            </p>

            <div className="mt-6" role="group" aria-label="Ideas">
              <p className="text-muted">Not sure where to start? Try one of these:</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => <button key={s} type="button" className="btn btn-ghost rounded-full border-line bg-card" onClick={() => setQuestion(s)}>{s}</button>)}
              </div>
            </div>
            <p className="mx-auto mt-10 max-w-xl text-sm text-muted">
              You cover anything private before a screenshot leaves this browser. {mode === 'gemini' ? 'Your question and the covered screenshot are sent to Google’s Gemini to read the screen. ' : ''}TechBridge never stores them, and never clicks anything for you.
            </p>
          </section>
        )}

        {view === 'workspace' && (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
            <aside aria-label="Your screenshot" className="lg:sticky lg:top-4 lg:self-start">
              <div className="surface overflow-hidden p-4">
                {shot ? (
                  <>
                    <div className="flex justify-center"><SpotlightShot url={shot.url} alt="Your screenshot with private areas covered" target={showTarget ? spotTarget : undefined} /></div>
                    {spotTarget && (
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <button type="button" className="btn" aria-pressed={showTarget} onClick={() => setShowTarget(!showTarget)}>{showTarget ? 'Hide highlight' : 'Show highlight'}</button>
                        <p className="text-sm text-muted">The yellow box is the AI&apos;s best guess of where to click. It can be wrong. Check it against your real screen.</p>
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm text-muted">Private areas covered. Kept only in this tab.</p>
                      <div className="flex flex-wrap gap-2">
                        {share.active
                          ? <button type="button" className="btn btn-primary" onClick={() => void captureInto('replace')}><ScreenIcon /> Take a new picture of my screen</button>
                          : share.supported && <button type="button" className="btn" onClick={() => setSharePrompt('replace')}><ScreenIcon /> Share my screen</button>}
                        <button type="button" className="btn" onClick={() => setPanel({ purpose: 'replace' })}><ImageIcon /> Replace screenshot</button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="grid place-items-center gap-3 rounded-2xl border-2 border-dashed border-line p-10 text-center">
                    <p className="text-xl font-bold">Show me your screen</p>
                    <p className="text-muted">A screenshot lets me point to the exact place. Press Windows + Shift + S, then Ctrl+V here.</p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {share.supported && <button type="button" className="btn btn-primary" onClick={() => (share.active ? void captureInto('replace') : setSharePrompt('replace'))}><ScreenIcon /> {share.active ? 'Take a picture of my screen' : 'Share my screen'}</button>}
                      <button type="button" className={share.supported ? 'btn' : 'btn btn-primary'} onClick={() => setPanel({ purpose: 'replace' })}><ImageIcon /> Add a screenshot</button>
                    </div>
                  </div>
                )}
              </div>
            </aside>

            <div className="space-y-5">
              {pip ? (
                <div role="status" className="rounded-2xl border-2 border-brand bg-brand-soft p-4 text-lg">
                  <p><strong>The floating companion is open.</strong> Use your other program; the next step stays in the small window on top. You do not need to come back here.</p>
                  <button type="button" className="btn mt-2" onClick={closeCompanion}>Bring coaching back to this page</button>
                </div>
              ) : pipSupported && (
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-3">
                  <button type="button" className="btn btn-primary" onClick={() => void openCompanion()}>Open floating companion</button>
                  <p className="min-w-0 flex-1 text-sm text-muted">A small window that stays on top of your other programs, with your next step and buttons. For sharing, choose the <strong>window</strong> of the program you are learning, not the whole screen or this page.</p>
                </div>
              )}
              {canSpeak && <label className="flex items-center gap-3 text-lg"><input type="checkbox" className="h-6 w-6" checked={autoRead} onChange={(e) => toggleAutoRead(e.target.checked)} /> Read each new instruction aloud automatically</label>}
              {speechIssue && <p role="alert" className="rounded-xl border-2 border-note bg-note-soft p-3 text-base">{speechIssue}</p>}
              {turns.length > 0 && <p className="rounded-2xl bg-brand-soft px-4 py-3 text-lg"><span className="font-bold text-brand-dark">You asked: </span>{turns[0]!.ask}</p>}

              {busy && (
                <div role="status" className="surface p-8">
                  <p className="text-2xl font-bold">Looking at your screen…</p>
                  <p className="mt-2 text-muted">This usually takes a few seconds.</p>
                </div>
              )}

              {!busy && last && (
                <>
                  {lastAction ? (
                    <>
                      <ActionCard action={lastAction} showHint={!!hintShown[last.id]} onHint={() => setHintShown({ ...hintShown, [last.id]: true })} />
                      {last.mark === 'done' ? (
                        <div role="status" className="rounded-2xl bg-brand-soft p-5">
                          <p className="text-xl font-bold text-brand-dark">Nice. You marked this step as done.</p>
                          <p className="mt-1 text-lg">Add a new screenshot so TechBridge can see what happened and find your next step.</p>
                          <button type="button" className="btn btn-primary btn-lg mt-3" onClick={() => (share.active ? void captureInto('next') : setPanel({ purpose: 'next' }))}>{share.active ? <><ScreenIcon /> Take a new picture of my screen</> : <><ImageIcon /> Add the new screenshot</>}</button>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap gap-3" role="group" aria-label="What happened?">
                            <button type="button" className="btn btn-primary btn-lg" onClick={markDone}>I did it</button>
                            <button type="button" className="btn btn-lg" onClick={markStuck}>I am stuck</button>
                          </div>
                          <p className="text-sm text-muted">After &ldquo;I did it&rdquo;, TechBridge looks at your screen again ({share.active ? 'a picture is taken for you to check and cover' : 'add a new screenshot'}) to see what happened. It never assumes a step worked.</p>
                        </>
                      )}
                    </>
                  ) : last.result.kind === 'adaptive' && last.result.status === 'looks_complete' ? (
                    <>
                      <SideCard result={last.result} onNeedShot={() => setPanel({ purpose: 'replace' })} />
                      <div className="flex flex-wrap gap-3">
                        <button type="button" className="btn btn-primary btn-lg" onClick={finish}>Yes, it worked</button>
                        <button type="button" className="btn btn-lg" onClick={() => void send('It is not finished yet. What else should I do?')}>Not yet</button>
                      </div>
                    </>
                  ) : (
                    <SideCard result={last.result} onNeedShot={() => setPanel({ purpose: 'replace' })} />
                  )}
                </>
              )}

              {last?.result.kind !== 'stop' && (
                <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (followup.trim() && !busy) { const t = followup.trim(); setFollowup(''); void send(t); } }}>
                  <label htmlFor="fu" className="sr-only">Ask a question or describe what you see</label>
                  <input id="fu" className="field min-w-0 flex-1 text-lg" maxLength={500} value={followup} onChange={(e) => setFollowup(e.target.value)} placeholder="Ask a question, or tell me what you see…" />
                  <button type="submit" className="btn" disabled={busy || !followup.trim()}>Send</button>
                  <VoiceButton onCommand={onVoice} />
                  <p className="basis-full text-sm text-muted">Do not type passwords, codes, or card or bank numbers here, and cover private details in any new screenshot.</p>
                </form>
              )}
              {shot && last?.result.kind !== 'stop' && <p className="-mt-2 text-sm text-muted">Your current screenshot is sent again with each question.</p>}

              {turns.some((t) => actionOf(t.result)) && (
                <section aria-labelledby="hist-h" className="surface p-5">
                  <h2 id="hist-h" className="text-lg font-bold">Steps so far</h2>
                  <ol className="mt-2 space-y-2">
                    {turns.map((t) => { const a = actionOf(t.result); return a ? (
                      <li key={t.id} className="flex items-start gap-3">
                        <span className={`chip shrink-0 ${t.mark === 'done' ? 'bg-brand-soft text-brand-dark' : t.mark === 'pending' ? 'bg-paper text-muted' : 'bg-note-soft text-note'}`}>
                          {t.mark === 'done' ? '✓ You did this' : t.mark === 'pending' ? 'Suggested' : 'Stuck'}
                        </span>
                        <span>{a.text}</span>
                      </li>) : null; })}
                  </ol>
                </section>
              )}

              {turns.length > 0 && !busy && last?.result.kind !== 'stop' && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                  <p className="text-muted">Finished, or ready to practice on your own?</p>
                  <button type="button" className="btn" onClick={finish}>Finish session</button>
                </div>
              )}
              {last?.result.kind === 'stop' && <button type="button" className="btn btn-primary btn-lg" onClick={newSession}>Start a new session</button>}
            </div>
          </div>
        )}

        {view === 'choice' && (
          <div className="mx-auto max-w-3xl">
            <FinishChoice goal={title} lesson={lesson} loading={lessonLoading} onPractice={() => setView('practice')} onGuide={() => setView('card')} onFinish={newSession} />
          </div>
        )}

        {view === 'practice' && (
          <div className="mx-auto max-w-3xl">
            <Practice steps={lesson && lesson.lesson.steps.length ? lessonPractice(lesson.lesson) : practiceItems(turns)} taskLabel={lesson?.lesson.reusable ? lesson.lesson.title : title} onBack={() => setView('choice')} onDone={(h) => { setHintLevels(h); setView('confirm'); }} />
          </div>
        )}

        {view === 'confirm' && (
          <div className="mx-auto max-w-3xl">
            <TeachBack
              prompt="Can you explain, in your own words, how you did that?"
              task={title} stepsShown={turns.filter((t) => actionOf(t.result)).length} mode={turns.find((t) => t.result.mode)?.result.mode ?? 'fixture'} onRestart={newSession}
              onOutcome={setOutcome} onCard={() => setView('card')}
              suggested={hintLevels.length ? suggestAssistance(hintLevels) : undefined} hintsUsed={hintLevels.filter((l) => l > 0).length}
            />
          </div>
        )}

        {view === 'card' && (
          <div className="space-y-5">
            <SkillCardView card={card} name={learnerName} onName={setLearnerName} guide={lesson} />
            <div className="mx-auto flex max-w-3xl flex-wrap gap-2 print:hidden">
              <button type="button" className="btn" onClick={() => setView(lesson ? 'choice' : 'confirm')}>Back</button>
              <button type="button" className="btn btn-primary" onClick={newSession}>Start a new session</button>
            </div>
          </div>
        )}
      </main>

      {sharePrompt && <ShareChoice onCancel={() => setSharePrompt(null)} onChoose={(h) => { const p = sharePrompt; setSharePrompt(null); void captureInto(p, undefined, h); }} />}

      {panel && !pip && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/50 p-4 sm:p-8" onClick={(e) => { if (e.target === e.currentTarget) setPanel(null); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="shield-h" className="surface mx-auto max-w-3xl bg-paper p-5 sm:p-8">
            {panel.note && <p role="status" className="mb-4 rounded-xl border-2 border-note bg-note-soft p-3">{panel.note}</p>}
            <PrivacyShield
              key={panel.purpose + (panel.file?.name ?? '') + String(panel.file?.lastModified ?? '')}
              onAnalyze={onShield} busy={busy} mode={mode} platform={platform === 'auto' ? 'windows' : platform} consented={consent !== null && consent.stream === share.stream}
              actionLabel={panel.purpose === 'attach' ? 'Use this screenshot' : 'Send this screenshot'} initialFile={panel.file} onCancel={() => setPanel(null)}
            />
          </div>
        </div>
      )}

      {pip && view === 'workspace' && createPortal(
        <Companion
          action={lastAction} side={last && !lastAction ? last.result : null} busy={busy} sharing={share.active} sharingWhat={share.surface === 'monitor' ? 'entire screen' : share.surface === 'window' ? 'one window' : share.surface === 'browser' ? 'one tab' : ''} shareMessage={share.message}
          canSpeak={canSpeak} autoRead={autoRead} onAutoRead={toggleAutoRead} speechIssue={speechIssue}
          spotlight={shot && last?.shotUrl === shot.url ? { url: shot.url, target: spotTarget, show: showTarget } : null} onToggleTarget={() => setShowTarget(!showTarget)}
          panel={panel ? (
            <PrivacyShield
              key={'c' + panel.purpose + (panel.file?.name ?? '') + String(panel.file?.lastModified ?? '')}
              onAnalyze={onShield} busy={busy} mode={mode} platform={platform === 'auto' ? 'windows' : platform} consented={consent !== null && consent.stream === share.stream}
              actionLabel={panel.purpose === 'attach' ? 'Use this screenshot' : 'Send this screenshot'} initialFile={panel.file} onCancel={() => setPanel(null)}
            />
          ) : null}
          panelNote={panel?.note || share.message} voice={<VoiceButton onCommand={onVoice} />}
          onDone={markDone} onStuck={markStuck} onRepeat={() => { warmUp(); speak(latestSpoken.current, speechHandlers); }} onStopReading={stopSpeaking}
          onAsk={(q) => void send(q)} onFinish={finish} onBack={closeCompanion}
          onStopShare={() => share.stop('Sharing stopped. Nothing more will be captured.')} onShare={() => void captureInto('replace', pip)}
        />, pip.document.body)}

      <footer className="mt-16 border-t border-line pt-4 text-sm text-muted">
        <p>Experimental student project. Not affiliated with or endorsed by Apple, Microsoft or Google. Guidance written by AI is always labeled and has not been independently verified. Always compare it with the real screen.</p>
      </footer>
    </div>
  );
}
