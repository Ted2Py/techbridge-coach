'use client';

import { useState } from 'react';

export const OUTCOMES = ['Independent', 'With a hint', 'Needs more practice', 'Skipped'] as const;
export type Outcome = (typeof OUTCOMES)[number];

export type Recap = { task: string; stepsShown: number; outcome: Outcome; mode: 'fixture' | 'local' | 'gemini'; goalReportedBy: 'human' };

export function TeachBack({
  prompt, task, stepsShown, mode, onRestart,
}: { prompt: string; task: string; stepsShown: number; mode: 'fixture' | 'local' | 'gemini'; onRestart: () => void }) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);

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
      <h2 id="tb-h" className="text-2xl font-bold">Teach-back</h2>
      <div className="rounded-2xl border-4 border-brand bg-brand-soft p-6">
        <p className="text-sm font-bold uppercase tracking-wide text-brand-dark">Invite the learner to try it</p>
        <p className="mt-2 text-2xl font-bold">{prompt}</p>
        <p className="mt-2">Let them show or explain it in their own words. This is practice, not a test.</p>
      </div>
      <fieldset className="card">
        <legend className="px-1 text-lg font-bold">How did it go?</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {OUTCOMES.map((o) => (
            <label key={o} className="flex min-h-12 items-center gap-3 rounded-xl border-2 border-line px-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
              <input type="radio" name="outcome" className="h-5 w-5" checked={outcome === o} onChange={() => setOutcome(o)} /> {o}
            </label>
          ))}
        </div>
      </fieldset>
      {recap && (
        <div className="card space-y-3" role="status">
          <h3 className="text-lg font-bold">Local recap</h3>
          <p>Task: {recap.task}. Steps shown: {recap.stepsShown}. Teach-back: <strong>{recap.outcome}</strong>.</p>
          <p className="text-muted">Completion is reported by you, not certified by AI. {recap.mode === 'fixture' && 'This session used sample mode.'}</p>
          {recap.outcome === 'Needs more practice' && <p>That is okay. Start a new session and try again with simpler steps, at the learner&rsquo;s pace.</p>}
          <p className="text-muted">The download contains no names, images or device details.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={download}>Download outcome (JSON)</button>
            <button type="button" className="btn btn-primary" onClick={onRestart}>Start a new session</button>
          </div>
        </div>
      )}
    </section>
  );
}
