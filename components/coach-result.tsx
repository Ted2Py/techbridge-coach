import type { CoachResult } from '@/lib/contracts';
import type { Action } from '@/lib/session';
import { ReadAloud } from './read-aloud';

export type UiMode = 'fixture' | 'local' | 'gemini' | 'unavailable' | null;

export function ModeBadge({ mode }: { mode: UiMode }) {
  if (!mode || mode === 'gemini') return null; // live mode is the normal case; only unusual modes get a badge
  const cfg = {
    fixture: { cls: 'bg-note-soft text-note border-note', text: 'SAMPLE MODE · canned examples, not live AI' },
    local: { cls: 'bg-info-soft text-info border-info', text: 'Local model mode' },
    unavailable: { cls: 'bg-stop-soft text-stop border-stop', text: 'Coaching unavailable (not configured)' },
  }[mode];
  return <span className={`inline-block rounded-full border px-3 py-1 text-sm font-bold ${cfg.cls}`}>{cfg.text}</span>;
}

const Icon = {
  check: <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20"><path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  spark: <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20"><path d="M10 2l1.7 5.3L17 9l-5.3 1.7L10 16l-1.7-5.3L3 9l5.3-1.7z" fill="currentColor" /></svg>,
  stop: <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22"><path d="M7 2h8l5 5v8l-5 5H7l-5-5V7z" fill="currentColor" /><path d="M11 6v6M11 15v1.5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /></svg>,
};

/** The one prominent next action, with where to look, why, and an optional hint. */
export function ActionCard({ action, showHint, onHint }: { action: Action; showHint: boolean; onHint: () => void }) {
  const verified = action.origin === 'verified';
  const draft = action.origin === 'draft';
  const priv = action.origin === 'private';
  return (
    <section aria-labelledby="next-h" className="surface space-y-5 p-6 sm:p-8">
      <div className="flex flex-wrap items-center gap-2">
        {verified
          ? <span className="chip bg-brand-soft text-brand-dark">{Icon.check} Verified instruction · checked on a real device</span>
          : priv
            ? <span className="chip bg-info-soft text-info">{Icon.check} Private step · you do this part yourself</span>
            : draft
            ? <span className="chip bg-note-soft text-note">{Icon.spark} Sample or draft instruction · not verified</span>
            : <span className="chip bg-note-soft text-note">{Icon.spark} AI-generated guidance · not independently verified</span>}
      </div>
      <div>
        <h2 id="next-h" className="text-sm font-bold uppercase tracking-wide text-muted">Your next step</h2>
        <p className="mt-2 text-3xl font-bold leading-snug sm:text-4xl">{action.text}</p>
      </div>
      <ReadAloud text={`${action.text}${action.whereToLook ? ` Where to look: ${action.whereToLook}` : ''}`} />
      {action.whereToLook && <p className="text-lg"><span className="font-bold">Where to look: </span>{action.whereToLook}</p>}
      {action.why && <p className="text-lg text-muted"><span className="font-bold text-ink">Why: </span>{action.why}</p>}
      {action.hint && (showHint
        ? <p role="status" className="rounded-xl bg-brand-soft p-4 text-lg"><span className="font-bold">Hint: </span>{action.hint}</p>
        : <button type="button" className="btn" onClick={onHint}>Show me a hint</button>)}
      {(verified || draft) && action.source && (
        <p className="text-sm text-muted">Source: <a className="inline-block py-1 font-bold text-brand-dark underline" href={action.source.url} target="_blank" rel="noopener noreferrer">{action.source.title}<span className="sr-only"> (opens in a new tab)</span></a></p>
      )}
      {!verified && !priv && <p className="text-sm text-muted">{draft ? 'This instruction has not been checked on a real device. ' : ''}Compare this with your real screen before you click. If it does not match, say so below.</p>}
    </section>
  );
}

export function SideCard({ result, onNeedShot }: { result: CoachResult; onNeedShot: () => void }) {
  if (result.kind === 'stop') {
    return (
      <section aria-labelledby="r-h" className="rounded-3xl border-2 border-stop bg-stop-soft p-6 sm:p-8">
        <h2 id="r-h" className="flex items-center gap-2 text-3xl font-bold text-stop">{Icon.stop} Please stop here</h2>
        <p className="mt-3 text-lg">{result.reason}</p>
        <ul className="mt-3 list-disc space-y-1 pl-6 text-lg">{result.guidance.map((g) => <li key={g}>{g}</li>)}</ul>
        {result.signals && result.signals.length > 0 && <p className="mt-3 text-xs text-muted">Reference: {result.signals.join(', ')}</p>}
        {result.learnMore && <p className="mt-3">Learn more: <a className="inline-block py-2 font-bold text-info underline" href={result.learnMore.url} target="_blank" rel="noopener noreferrer">{result.learnMore.title}<span className="sr-only"> (opens in a new tab)</span></a></p>}
      </section>
    );
  }
  if (result.kind === 'error') {
    return (
      <section aria-labelledby="r-h" className="surface p-6 sm:p-8">
        <h2 id="r-h" className="text-2xl font-bold">That did not work</h2>
        <p className="mt-2 text-lg">{result.message}</p>
      </section>
    );
  }
  if (result.kind === 'clarify') {
    return (
      <section aria-labelledby="r-h" className="surface p-6 sm:p-8">
        <h2 id="r-h" className="text-2xl font-bold">I need a little more to help safely</h2>
        <p className="mt-2 text-lg">{result.message}</p>
        <button type="button" className="btn mt-4" onClick={onNeedShot}>Add a different screenshot</button>
      </section>
    );
  }
  if (result.kind === 'adaptive') {
    if (result.status === 'needs_clarification' || result.status === 'unsure') {
      return (
        <section aria-labelledby="r-h" className="surface space-y-3 p-6 sm:p-8">
          <span className="chip bg-note-soft text-note">{Icon.spark} AI-generated</span>
          <h2 id="r-h" className="text-2xl font-bold">{result.clarifyingQuestion ?? 'I am not sure yet. Can you tell me a little more?'}</h2>
          {result.screenSummary && <p className="text-lg text-muted">What I can see: {result.screenSummary}</p>}
          <button type="button" className="btn" onClick={onNeedShot}>Add or replace the screenshot</button>
        </section>
      );
    }
    if (result.status === 'looks_complete') {
      return (
        <section aria-labelledby="r-h" className="surface space-y-3 p-6 sm:p-8">
          <span className="chip bg-note-soft text-note">{Icon.spark} AI-generated</span>
          <h2 id="r-h" className="text-3xl font-bold">This looks finished</h2>
          <p className="text-lg">{result.screenSummary}</p>
          <p className="text-muted">That is only my reading of the picture. You are the one who can tell whether it worked.</p>
        </section>
      );
    }
  }
  return null;
}
