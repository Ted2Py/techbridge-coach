'use client';

import { useState } from 'react';
import type { PracticeItem } from '@/lib/session';

/**
 * Independent practice, written to the learner ("you"). Each step shows its OBJECTIVE first; only the solution is withheld.
 * Hints get stronger (hint 1 -> hint 2 -> full answer) and every hint is counted.
 * TechBridge cannot see your real screen here, so it never claims you succeeded: you say when you finished.
 */
export function Practice({ steps, taskLabel, onDone, onBack }: { steps: PracticeItem[]; taskLabel: string; onDone: (hintLevelsUsed: number[]) => void; onBack: () => void }) {
  const [i, setI] = useState(0);
  const [level, setLevel] = useState(0); // hint level shown for the current step
  const [used, setUsed] = useState<number[]>([]); // max hint level per finished step

  if (steps.length === 0) {
    return (
      <section className="card space-y-3">
        <h2 className="text-2xl font-bold">Practice is not available</h2>
        <p>There are no steps to practise for this skill, so TechBridge cannot offer hints. You can still say how it went.</p>
        <button type="button" className="btn btn-primary" onClick={() => onDone([])}>Go to confirmation</button>
      </section>
    );
  }
  const step = steps[i]!;
  function next() {
    const u = [...used, level];
    if (i + 1 >= steps.length) { onDone(u); return; }
    setUsed(u); setI(i + 1); setLevel(0);
  }

  return (
    <section aria-labelledby="pr-h" className="space-y-5">
      <h2 id="pr-h" className="text-2xl font-bold">Practice: now you do it</h2>
      <div className="rounded-2xl border-4 border-brand bg-brand-soft p-6">
        <p className="text-sm font-bold uppercase tracking-wide text-brand-dark">Your turn</p>
        <p className="mt-2 text-3xl font-bold leading-snug">Try it again yourself: {taskLabel}. Go first, and ask for help only if you need it.</p>
        <p className="mt-2">Start from the beginning on your real device. TechBridge will not click or point for you. The answer stays hidden unless you ask for a hint.</p>
      </div>
      <div className="card space-y-3" aria-live="polite">
        <p className="font-bold">Step {i + 1} of {steps.length}</p>
        <div className="flex gap-1" aria-hidden="true">
          {steps.map((st, k) => <span key={st.id} className={`h-2 flex-1 rounded-full ${k < i ? 'bg-brand' : k === i ? 'bg-brand/50' : 'bg-line'}`} />)}
        </div>
        <div className="rounded-xl border-2 border-brand bg-white p-3"><p className="text-sm font-bold uppercase tracking-wide text-brand-dark">Your goal for this step</p><p className="mt-1 text-xl font-bold">{step.objective}</p></div>
        {level === 0 && <p className="text-muted">You have not used a hint on this step yet.</p>}
        {level >= 1 && <p className="rounded-lg border-2 border-info bg-info-soft p-3"><span className="font-bold">Hint 1:</span> {step.hint1}</p>}
        {level >= 2 && <p className="rounded-lg border-2 border-info bg-info-soft p-3"><span className="font-bold">Hint 2:</span> {step.hint2}</p>}
        {level >= 3 && <p className="rounded-lg border-2 border-note bg-note-soft p-3"><span className="font-bold">Answer:</span> {step.answer}</p>}
        <div className="flex flex-wrap gap-2">
          {level < 3 && (
            <button type="button" className="btn" onClick={() => setLevel((l) => l + 1)}>
              {level === 0 ? 'Show a hint' : level === 1 ? 'Show a stronger hint' : 'Show the answer'}
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={next}>{i + 1 >= steps.length ? 'I finished the last step' : 'I finished this step'}</button>
        </div>
      </div>
      <button type="button" className="btn" onClick={onBack}>Back to coaching</button>
    </section>
  );
}
