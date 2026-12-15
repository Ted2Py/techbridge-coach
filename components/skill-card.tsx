'use client';

import type { SessionCard } from '@/lib/session';
import type { LessonResult } from '@/lib/lesson';

/** Printable take-home card built from the actual session. Printing hides everything else (see globals.css). */
export function SkillCardView({ card, name, onName, guide }: { card: SessionCard; name: string; onName: (n: string) => void; guide?: LessonResult | null }) {
  const row = (i: SessionCard['confirmed'][number]) => (
    <li key={`${i.n}-${i.text}`} className="rounded-2xl border border-line p-4">
      <p className="text-xl"><span className="font-bold">{i.n}.</span> {i.text}</p>
      {i.whereToLook && <p className="mt-1 text-base text-muted">Where to look: {i.whereToLook}</p>}
      {i.why && <p className="text-base text-muted">Why: {i.why}</p>}
      <p className="mt-1 text-sm font-bold text-muted">{i.origin === 'verified' ? 'Verified instruction' : i.origin === 'draft' ? 'Draft or sample, not verified' : i.origin === 'private' ? 'Private step, done by you' : 'AI-generated, not independently verified'}</p>
    </li>
  );
  return (
    <section aria-labelledby="sc-h" className="space-y-6">
      <div className="mx-auto max-w-3xl space-y-3 print:hidden">
        <h2 id="sc-h" className="text-3xl font-bold">Your take-home skill card</h2>
        <p className="text-lg text-muted">Built from what you actually did in this session. Print it, or keep it next to the computer.</p>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="learner-name" className="block font-bold">First name on the card (optional)</label>
            <input id="learner-name" className="field mt-1 w-64" maxLength={30} value={name} onChange={(e) => onName(e.target.value)} autoComplete="off" />
          </div>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>Print the card</button>
        </div>
      </div>

      <article id="skill-card" aria-label="Skill card preview" className="surface mx-auto max-w-3xl p-8 print:border print:shadow-none">
        <p className="text-sm font-bold uppercase tracking-wide text-brand-dark">TechBridge skill card · {card.platformLabel}</p>
        <h3 className="mt-1 text-3xl font-bold leading-tight">{card.title}</h3>
        <p className="mt-1 text-muted">{card.learnerName ? `${card.learnerName} · ` : ''}{card.date} · Help needed: <strong>{card.assistance}</strong> (reported by you)</p>

        {guide && guide.lesson.reusable && guide.lesson.steps.length > 0 && (<>
          <h4 className="mt-6 text-xl font-bold">Reusable guide: {guide.lesson.title}</h4>
          <p className="text-muted">{guide.lesson.objective}</p>
          <ol className="mt-2 space-y-3">{guide.lesson.steps.map((x, i) => (
            <li key={`${i}-${x.instruction}`} className="rounded-2xl border border-line p-4">
              <p className="text-xl"><span className="font-bold">{i + 1}.</span> {x.instruction}</p>
              <p className="mt-1 text-base text-muted">Goal: {x.objective}</p>
            </li>))}</ol>
          <p className="mt-2 text-sm font-bold text-muted">{guide.source === 'ai' ? 'AI-generalized from your session, not independently verified. Check each step against the real screen.' : 'Made from the steps you confirmed, not independently verified.'}</p>
          {guide.lesson.cardTips.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-6">{guide.lesson.cardTips.map((t) => <li key={t}>{t}</li>)}</ul>}
        </>)}

        <h4 className="mt-6 text-xl font-bold">{guide && guide.lesson.reusable ? 'What you did this time' : 'Steps you did'}</h4>
        {card.confirmed.length ? <ol className="mt-2 space-y-3">{card.confirmed.map(row)}</ol> : <p className="mt-2 text-muted">No steps were marked as done in this session.</p>}

        {card.suggested.length > 0 && (<>
          <h4 className="mt-6 text-xl font-bold">Also suggested (not confirmed)</h4>
          <p className="text-muted">These were shown but not marked as done. Check each against the real screen.</p>
          <ol className="mt-2 space-y-3">{card.suggested.map(row)}</ol>
        </>)}

        {(card.anyAi || card.anyDraft) && <p className="mt-5 rounded-xl border-2 border-note bg-note-soft p-3 font-bold text-note">Some steps are AI-written or unverified drafts. Check each against the real screen.</p>}

        <h4 className="mt-6 text-xl font-bold">Good to remember</h4>
        <ul className="mt-1 list-disc space-y-1 pl-6">{card.tips.map((t) => <li key={t}>{t}</li>)}</ul>
        {card.sources.length > 0 && (<>
          <h4 className="mt-6 text-xl font-bold">Where this comes from</h4>
          <ul className="mt-1 list-disc space-y-1 pl-6 text-base">{card.sources.map((s) => <li key={s.url}>{s.title}: {s.url}{s.reviewed ? '' : ' (not yet reviewed)'}</li>)}</ul>
        </>)}
        <p className="mt-6 text-sm text-muted">Completion is reported by you. TechBridge does not check that it worked. Experimental student project; not affiliated with Microsoft, Apple or Google.</p>
      </article>
    </section>
  );
}
