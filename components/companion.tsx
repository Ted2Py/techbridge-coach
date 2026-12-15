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
  sharingWhat?: string;
  shareMessage: string;
  canSpeak: boolean;
  autoRead: boolean;
  speechIssue?: string;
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
  const [showMe, setShowMe] = useState(false);
  if (p.panel) {
    return (
      <div className="min-h-screen bg-paper p-2 text-ink" data-testid="companion-review">
        {p.panelNote && <p role="status" className="mb-2 rounded-xl border-2 border-note bg-note-soft p-2 text-sm">{p.panelNote}</p>}
        {p.panel}
      </div>
    );
  }
  const btn = 'btn min-h-12 px-3 text-base';
  return (
    <div className="min-h-screen space-y-2 bg-paper p-2 text-ink" data-testid="companion">
      {p.sharing
        ? (
          <div role="status" className="flex items-center gap-2 rounded-xl border-2 border-stop bg-white px-2 py-1">
            <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full bg-stop" />
            <p className="min-w-0 flex-1 text-sm font-bold">Sharing{p.sharingWhat ? ` ${p.sharingWhat}` : ''}</p>
            <button type="button" className="btn min-h-10 border-stop! bg-stop! px-3 text-sm text-white!" onClick={p.onStopShare}>Stop</button>
          </div>
        )
        : <div className="flex flex-col items-center gap-2 rounded-xl bg-note-soft p-3 text-center text-sm"><p>{p.shareMessage || 'Not sharing your screen.'}</p><button type="button" className="btn min-h-10 px-4 text-sm" onClick={p.onShare}>Share my screen</button></div>}

      {p.busy && <p role="status" className="rounded-xl bg-brand-soft p-3 text-lg font-bold">Looking at your screen…</p>}

      {!p.busy && p.action && (
        <section aria-labelledby="c-next" className="rounded-2xl border border-line bg-white p-3">
          <h2 id="c-next" className="sr-only">Your next step</h2>
          <p className="text-xl font-extrabold leading-snug">{p.action.text}</p>
        </section>
      )}
      {!p.busy && !p.action && p.side && <SideCard result={p.side} onNeedShot={p.onDone} />}

      {p.speechIssue && <p role="alert" className="rounded-xl border-2 border-note bg-note-soft p-2 text-sm">{p.speechIssue}</p>}
      {!p.busy && p.action && (
        <>
          <button type="button" className="btn btn-primary min-h-14 w-full text-lg" onClick={p.onDone}>I&apos;m done</button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={btn} onClick={p.onStuck}>I&apos;m stuck</button>
            {p.canSpeak ? <button type="button" className={btn} onClick={p.onRepeat}>🔊 Repeat</button> : <span />}
          </div>
          <div className="flex flex-wrap items-start gap-2">
            {p.voice}
            {p.spotlight && <button type="button" className={btn} aria-expanded={showMe} onClick={() => setShowMe(!showMe)}>👁 Show me</button>}
          </div>
          {showMe && p.spotlight && (
            <div className="space-y-2 rounded-xl border border-line bg-white p-2">
              <SpotlightShot url={p.spotlight.url} alt="Your shared screen picture" target={p.spotlight.show ? p.spotlight.target : undefined} maxH="200px" />
              {p.action.whereToLook && <p className="text-sm"><span className="font-bold">Where to look: </span>{p.action.whereToLook}</p>}
              <p className="text-xs text-muted">The yellow box is an AI guess and can be wrong.</p>
              {p.spotlight.target && <button type="button" className="btn min-h-10 px-3 text-sm" aria-pressed={p.spotlight.show} onClick={p.onToggleTarget}>{p.spotlight.show ? 'Hide highlight' : 'Show highlight'}</button>}
            </div>
          )}
        </>
      )}

      <details className="rounded-xl border border-line bg-white p-2">
        <summary className="min-h-10 cursor-pointer py-2 text-base font-bold">More</summary>
        <div className="space-y-2 pt-1">
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (q.trim() && !p.busy) { p.onAsk(q.trim()); setQ(''); } }}>
            <label htmlFor="c-q" className="sr-only">Type a question</label>
            <input id="c-q" className="field min-w-0 flex-1" maxLength={500} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a question…" />
            <button type="submit" className="btn" disabled={p.busy || !q.trim()}>Ask</button>
          </form>
          <p className="text-xs text-muted">Never type passwords, codes or card numbers.</p>
          {p.canSpeak && (
            <>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={p.autoRead} onChange={(e) => p.onAutoRead(e.target.checked)} /> Read each new instruction aloud</label>
              <button type="button" className="btn min-h-10 px-3 text-sm" onClick={p.onStopReading}>Stop reading</button>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn min-h-10 px-3 text-sm" onClick={p.onFinish}>Finish learning session</button>
            <button type="button" className="btn min-h-10 px-3 text-sm" onClick={p.onBack}>Back to main page</button>
          </div>
        </div>
      </details>
    </div>
  );
}
