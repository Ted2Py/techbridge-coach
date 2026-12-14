'use client';

import { useState } from 'react';

export const OUTCOMES = ['Independent', 'With a hint', 'Needs more practice', 'Skipped'] as const;
/** What the learner reads for each (first person; the stored values stay stable). */
export const OUTCOME_LABELS: Record<(typeof OUTCOMES)[number], string> = { Independent: 'I did it on my own', 'With a hint': 'I needed a hint', 'Needs more practice': 'I need more practice', Skipped: 'I skipped practice' };
export type Outcome = (typeof OUTCOMES)[number];

export type Recap = { task: string; stepsShown: number; outcome: Outcome; mode: 'fixture' | 'local' | 'gemini'; goalReportedBy: 'human' };

export function TeachBack({
  prompt, task, stepsShown, mode, onRestart, onOutcome, onCard, suggested, hintsUsed,
}: {
  prompt: string; task: string; stepsShown: number; mode: 'fixture' | 'local' | 'gemini'; onRestart: () => void;
  /** Called whenever you pick or change the outcome. */
  onOutcome?: (o: Outcome) => void; onCard?: () => void;
  /** What practice suggests (never pre-selected: you decide). */
  suggested?: string; hintsUsed?: number;
}) {
  const [outcome, setOutcomeState] = useState<Outcome | null>(null);
  const setOutcome = (o: Outcome) => { setOutcomeState(o); onOutcome?.(o); };

  const recap: Recap | null = outcome ? { task, stepsShown, outcome, mode, goalReportedBy: 'human' } : null;

  function download() {
    if (!recap) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(recap, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'techbridge-outcome.json'; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section aria-labelledby="tb-h" className="space-y-5">
      <h2 id="tb-h" className="text-2xl font-bold">Confirm and teach back</h2>
      <div className="rounded-2xl border-4 border-brand bg-brand-soft p-6">
        <p className="text-sm font-bold uppercase tracking-wide text-brand-dark">Say it in your own words</p>
        <p className="mt-2 text-2xl font-bold">{prompt}</p>
        <p className="mt-2">Show or explain it out loud, or just think it through. This is practice, not a test.</p>
      </div>
      <fieldset className="card">
        <legend className="px-1 text-lg font-bold">How did it go for you?</legend>
        {suggested !== undefined && <p className="px-1 text-muted">During practice: {hintsUsed === 1 ? '1 step needed a hint' : `${hintsUsed ?? 0} steps needed a hint`}, which suggests &ldquo;{OUTCOME_LABELS[suggested as Outcome] ?? suggested}&rdquo;. You know best, so you decide.</p>}
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {OUTCOMES.map((o) => (
            <label key={o} className="flex min-h-12 items-center gap-3 rounded-xl border-2 border-line px-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
              <input type="radio" name="outcome" className="h-5 w-5" checked={outcome === o} onChange={() => setOutcome(o)} /> {OUTCOME_LABELS[o]}
            </label>
          ))}
        </div>
      </fieldset>
      {recap && (
        <div className="card space-y-3" role="status">
          <h3 className="text-lg font-bold">Local recap</h3>
          <p>Task: {recap.task}. Steps shown: {recap.stepsShown}. You said: <strong>{OUTCOME_LABELS[recap.outcome]}</strong>.</p>
          <p className="text-muted">This is what you reported. It is not checked or certified by AI. {recap.mode === 'fixture' && 'This session used sample mode.'}</p>
          {recap.outcome === 'Needs more practice' && <p>That is okay. Start a new session and try again with simpler steps, at your own pace.</p>}
          <p className="text-muted">The download contains no names, images or device details.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={download}>Download outcome (JSON)</button>
            {onCard && <button type="button" className="btn btn-primary" onClick={onCard}>Make the take-home skill card</button>}
            <button type="button" className="btn" onClick={onRestart}>Start a new session</button>
          </div>
        </div>
      )}
    </section>
  );
}
