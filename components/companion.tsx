'use client';

import { useState, type ReactNode } from 'react';
import type { CoachResult, Target } from '@/lib/contracts';
import type { Action } from '@/lib/session';
import { SideCard } from './coach-result';
import { SpotlightShot } from './spotlight';

/**
 * The floating companion (Document Picture-in-Picture). It is a second VIEW of the SAME session state held by the main page:
 * every handler below is the main page's own handler, so history, hints, practice and the skill card stay consistent.
 * While the Privacy Shield is open it takes over this window, so the learner never has to go back to the TechBridge tab.
 */
export type CompanionProps = {
  action: Action | null;
  side: CoachResult | null;
  busy: boolean;
  sharing: boolean;
  shareMessage: string;
  canSpeak: boolean;
  autoRead: boolean;
  spotlight: { url: string; target?: Target; show: boolean } | null;
  panel: ReactNode | null;
  panelNote: string;
  voice: ReactNode;
  onDone: () => void; onStuck: () => void; onRepeat: () => void; onStopReading: () => void;
  onAsk: (q: string) => void; onFinish: () => void; onBack: () => void;
  onStopShare: () => void; onShare: () => void; onAutoRead: (v: boolean) => void; onToggleTarget: () => void;
};

export function Companion(p: CompanionProps) {
  const [q, setQ] = useState('');
  if (p.panel) {
    return (
      <div className="min-h-screen bg-paper p-3 text-ink">
        {p.panelNote && <p role="status" className="mb-3 rounded-xl border-2 border-note bg-note-soft p-3 text-base">{p.panelNote}</p>}
        {p.panel}
      </div>
    );
  }
  return (
    <div className="min-h-screen space-y-3 bg-paper p-3 text-ink" data-testid="companion">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-base font-extrabold text-brand-dark">TechBridge Companion</h1>
        <button type="button" className="btn min-h-10 px-3 text-sm" onClick={p.onBack}>Back to main page</button>
      </div>

      {p.sharing
        ? (
          <div role="status" className="flex items-center gap-2 rounded-xl border-2 border-stop bg-white p-2">
            <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full bg-stop" />
            <p className="min-w-0 flex-1 text-sm"><strong>Sharing your screen.</strong> Stays on this computer.</p>
            <button type="button" className="btn min-h-10 border-stop! bg-stop! px-3 text-sm text-white!" onClick={p.onStopShare}>Stop sharing</button>
          </div>
        )
        : <div className="rounded-xl bg-note-soft p-2 text-sm"><p>Not sharing your screen. {p.shareMessage}</p><button type="button" className="btn mt-1 min-h-10 px-3 text-sm" onClick={p.onShare}>Share my screen</button></div>}

      {p.busy && <p role="status" className="rounded-xl bg-brand-soft p-4 text-xl font-bold">Looking at your screen…</p>}

      {!p.busy && p.action && (
        <section aria-labelledby="c-next" className="space-y-3 rounded-2xl border border-line bg-white p-4">
          <h2 id="c-next" className="text-xs font-bold uppercase tracking-wide text-muted">Your next step</h2>
          <p className="text-2xl font-extrabold leading-snug">{p.action.text}</p>
          {p.action.whereToLook && <p className="text-base"><span className="font-bold">Where to look: </span>{p.action.whereToLook}</p>}
          <p className="text-xs text-muted">{p.action.origin === 'verified' ? 'Verified instruction' : p.action.origin === 'draft' ? 'Sample or draft, not verified' : 'AI-generated, not independently verified. Compare with your real screen.'}</p>
          {p.spotlight && (
            <div className="space-y-1">
              <SpotlightShot url={p.spotlight.url} alt="Your shared screen picture" target={p.spotlight.show ? p.spotlight.target : undefined} maxH="30vh" />
              {p.spotlight.target && <button type="button" className="btn min-h-10 px-3 text-sm" aria-pressed={p.spotlight.show} onClick={p.onToggleTarget}>{p.spotlight.show ? 'Hide highlight' : 'Show highlight'}</button>}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary btn-lg" onClick={p.onDone}>I&apos;m done</button>
            <button type="button" className="btn btn-lg" onClick={p.onStuck}>I&apos;m stuck</button>
          </div>
        </section>
      )}
      {!p.busy && !p.action && p.side && <SideCard result={p.side} onNeedShot={p.onDone} />}

      <div className="flex flex-wrap items-center gap-2">
        {p.canSpeak && <><button type="button" className="btn min-h-10 px-3 text-sm" onClick={p.onRepeat}>🔊 Repeat instruction</button><button type="button" className="btn min-h-10 px-3 text-sm" onClick={p.onStopReading}>Stop reading</button></>}
        {p.voice}
      </div>
      {p.canSpeak && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={p.autoRead} onChange={(e) => p.onAutoRead(e.target.checked)} /> Read each new instruction aloud</label>}

      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (q.trim() && !p.busy) { p.onAsk(q.trim()); setQ(''); } }}>
        <label htmlFor="c-q" className="sr-only">Ask a question</label>
        <input id="c-q" className="field min-w-0 flex-1" maxLength={500} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask a question…" />
        <button type="submit" className="btn" disabled={p.busy || !q.trim()}>Ask</button>
      </form>
      <p className="text-xs text-muted">Never type passwords, codes or card numbers.</p>
      <button type="button" className="btn w-full" onClick={p.onFinish}>Finish learning session</button>
    </div>
  );
}
