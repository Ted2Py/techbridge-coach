'use client';

import type { LessonResult } from '@/lib/lesson';

/** Shown after the original task is done. Practising a one-time action is never forced. */
export function FinishChoice({ goal, lesson, loading, onPractice, onGuide, onFinish }: {
  goal: string; lesson: LessonResult | null; loading: boolean; onPractice: () => void; onGuide: () => void; onFinish: () => void;
}) {
  const oneTime = lesson?.lesson.reusable === false;
  return (
    <section aria-labelledby="fc-h" className="space-y-5">
      <div className="rounded-2xl border-4 border-brand bg-brand-soft p-6">
        <h2 id="fc-h" className="text-3xl font-bold">You finished: {goal}</h2>
        <p className="mt-2 text-lg">What would you like to do next? Nothing here is required.</p>
      </div>
      {loading && <p role="status" className="text-muted">Getting a reusable version of this skill ready…</p>}
      {!loading && lesson && (
        <p role="status" className="text-muted">
          {lesson.source === 'ai' ? `AI-written reusable skill: “${lesson.lesson.title}”. Not independently verified.` : 'A reusable guide was made from the steps you did. Not independently verified.'}
          {oneTime && ' This looks like a one-time task, so there may be nothing worth practising.'}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <button type="button" className="btn btn-primary btn-lg" disabled={loading} onClick={onPractice}>{oneTime ? 'Practice anyway' : 'Practice now'}</button>
        <button type="button" className="btn btn-lg" disabled={loading} onClick={onGuide}>Save a reusable guide</button>
        <button type="button" className="btn btn-lg" onClick={onFinish}>Finish</button>
      </div>
    </section>
  );
}
