'use client';

import { useState } from 'react';
import { hintFor } from '@/lib/skill';
import type { Step } from '@/lib/contracts';

/**
 * Independent practice. The answer is withheld: the learner works on the real device and the volunteer watches.
 * Hints come only from the curated instruction (vague -> specific -> full answer). Every hint is counted.
 * TechBridge cannot see the learner's real screen here, so it never claims the learner succeeded.
 */
export function Practice({ steps, taskLabel, onDone, onBack }: { steps: Step[]; taskLabel: string; onDone: (hintLevelsUsed: number[]) => void; onBack: () => void }) {
  const [i, setI] = useState(0);
  const [level, setLevel] = useState(0); // hint level shown for the current step
  const [used, setUsed] = useState<number[]>([]); // max hint level per finished step

  if (steps.length === 0) {
    return (
      <section className="card space-y-3">
        <h2 className="text-2xl font-bold">Practice is not available</h2>
        <p>There are no approved steps for this skill in this mode, so TechBridge cannot offer hints. You can still confirm the outcome yourself.</p>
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
      <h2 id="pr-h" className="text-2xl font-bold">Practice: now the learner does it</h2>
      <div className="rounded-2xl border-4 border-brand bg-brand-soft p-6">
        <p className="text-sm font-bold uppercase tracking-wide text-brand-dark">Say to the learner</p>
        <p className="mt-2 text-3xl font-bold leading-snug">Please {taskLabel.toLowerCase()} again. Try it yourself first.</p>
        <p className="mt-2">They start from the beginning of the task on the real device. Do not point or click for them. The answer stays hidden unless they ask for help.</p>
      </div>
      <div className="card space-y-3" aria-live="polite">
        <p className="font-bold">Step {i + 1} of {steps.length}</p>
        <div className="flex gap-1" aria-hidden="true">
          {steps.map((st, k) => <span key={st.id} className={`h-2 flex-1 rounded-full ${k < i ? 'bg-brand' : k === i ? 'bg-brand/50' : 'bg-line'}`} />)}
        </div>
        {level === 0 && <p className="text-muted">No hint used on this step yet.</p>}
        {level >= 1 && <p className="rounded-lg border-2 border-info bg-info-soft p-3"><span className="font-bold">Hint 1:</span> {hintFor(step, 1)}</p>}
        {level >= 2 && <p className="rounded-lg border-2 border-info bg-info-soft p-3"><span className="font-bold">Hint 2:</span> {hintFor(step, 2)}</p>}
        {level >= 3 && <p className="rounded-lg border-2 border-note bg-note-soft p-3"><span className="font-bold">Answer:</span> {hintFor(step, 3)}</p>}
        <div className="flex flex-wrap gap-2">
          {level < 3 && (
            <button type="button" className="btn" onClick={() => setLevel((l) => l + 1)}>
              {level === 0 ? 'Show a hint' : level === 1 ? 'Show a stronger hint' : 'Show the answer'}
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={next}>{i + 1 >= steps.length ? 'Finished: learner completed the last step' : 'Learner finished this step'}</button>
        </div>
      </div>
      <button type="button" className="btn" onClick={onBack}>Back to coaching</button>
    </section>
  );
}
