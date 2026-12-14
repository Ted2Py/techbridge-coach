import type { CoachResult } from '@/lib/contracts';

export type UiMode = 'fixture' | 'local' | 'gemini' | 'unavailable' | null;

export function ModeBadge({ mode }: { mode: UiMode }) {
  if (!mode) return null;
  const cfg = {
    fixture: { cls: 'bg-note-soft text-note border-note', text: 'SAMPLE MODE · canned results, not live SI output' },
    local: { cls: 'bg-info-soft text-info border-info', text: 'LOCAL MODEL MODE · private, on this computer' },
    gemini: { cls: 'bg-info-soft text-info border-info', text: 'LIVE · GEMINI · screenshot is sent to Google' },
    unavailable: { cls: 'bg-stop-soft text-stop border-stop', text: 'Analysis unavailable (provider not configured)' },
  }[mode];
  return <span className={`inline-block rounded-full border-2 px-3 py-1 text-sm font-bold ${cfg.cls}`}>{cfg.text}</span>;
}

export function CoachResultView({ result }: { result: CoachResult }) {
  const label = result.mode === 'fixture' ? 'Sample mode result (a simulation, not from a model)' : result.mode === 'gemini' ? 'Result from Gemini (reviewed by TechBridge rules)' : 'Result from the local model (reviewed by TechBridge rules)';
  if (result.kind === 'stop') {
    return (
      <section aria-labelledby="r-h" className="rounded-2xl border-4 border-stop bg-stop-soft p-5">
        <p className="text-sm font-bold text-stop">{label}</p>
        <h2 id="r-h" className="mt-1 flex items-center gap-2 text-2xl font-bold text-stop"><span aria-hidden="true">⛔</span> Stop. Do not continue on this screen.</h2>
        <p className="mt-3 text-lg">{result.reason}</p>
        <ul className="mt-3 list-disc space-y-1 pl-6 text-lg">{result.guidance.map((g) => <li key={g}>{g}</li>)}</ul>
        {result.learnMore && (
          <p className="mt-3">Learn more: <a className="inline-block py-2 font-bold text-info underline" href={result.learnMore.url} target="_blank" rel="noopener noreferrer">{result.learnMore.title}<span className="sr-only"> (opens in a new tab)</span></a></p>
        )}
      </section>
    );
  }
  if (result.kind === 'clarify') {
    return (
      <section aria-labelledby="r-h" className="rounded-2xl border-4 border-info bg-info-soft p-5">
        <p className="text-sm font-bold text-info">{label}</p>
        <h2 id="r-h" className="mt-1 flex items-center gap-2 text-2xl font-bold text-info"><span aria-hidden="true">❓</span> We need a little more to help safely</h2>
        <p className="mt-3 text-lg">{result.message}</p>
      </section>
    );
  }
  if (result.kind === 'error') {
    return (
      <section aria-labelledby="r-h" className="rounded-2xl border-4 border-note bg-note-soft p-5">
        <h2 id="r-h" className="flex items-center gap-2 text-2xl font-bold text-note"><span aria-hidden="true">⚠️</span> Something went wrong</h2>
        <p className="mt-3 text-lg">{result.message}</p>
      </section>
    );
  }
  return (
    <section aria-labelledby="r-h" className="space-y-4">
      <p className="text-sm font-bold text-muted">{label}</p>
      <h2 id="r-h" className="sr-only">Next step</h2>
      <div className="rounded-2xl border-4 border-brand bg-brand-soft p-6">
        <p className="text-sm font-bold uppercase tracking-wide text-brand-dark">Say to the learner</p>
        <p className="mt-2 text-3xl font-bold leading-snug">{result.instruction}</p>
      </div>
      <div className="card">
        <p className="font-bold">For you, the volunteer</p>
        <p className="mt-1">{result.volunteerNote}</p>
      </div>
      <div className="rounded-xl border-2 border-note bg-note-soft p-4 text-note">
        <p className="font-bold">✔ Check before the learner acts</p>
        <p>Compare this step with the real screen. If they do not match, choose &ldquo;Not the same screen&rdquo;.</p>
        {result.stepVerified
          ? <p className="mt-2 font-bold">✔ This step was checked on a real device by the student.</p>
          : <p className="mt-2 font-bold">This step is a draft and has not been verified on a real device yet.</p>}
      </div>
      <p className="text-sm">
        Source: <a className="inline-block py-2 font-bold text-info underline" href={result.source.url} target="_blank" rel="noopener noreferrer">{result.source.title}<span className="sr-only"> (opens in a new tab)</span></a>
        {' '}· {result.source.reviewedDate ? `reviewed ${result.source.reviewedDate}` : 'not yet reviewed by the student'}
      </p>
    </section>
  );
}
