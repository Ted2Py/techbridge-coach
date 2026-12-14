'use client';

import type { SkillCard } from '@/lib/skill';

/** Printable take-home card. Printing hides everything else on the page (see globals.css). */
export function SkillCardView({ card, onName, name }: { card: SkillCard; name: string; onName: (n: string) => void }) {
  return (
    <section aria-labelledby="sc-h" className="space-y-4">
      <div className="space-y-2 print:hidden">
        <h2 id="sc-h" className="text-2xl font-bold">Take-home skill card</h2>
        <label htmlFor="learner-name" className="block font-bold">Learner&rsquo;s first name (optional, printed on the card only)</label>
        <input id="learner-name" className="field max-w-xs" maxLength={30} value={name} onChange={(e) => onName(e.target.value)} autoComplete="off" />
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>Print the card</button>
        </div>
        <p className="text-sm text-muted">The card is made in this browser from TechBridge&rsquo;s curated steps. Nothing is saved or uploaded.</p>
      </div>

      <article id="skill-card" aria-label="Skill card preview" className="rounded-2xl border-4 border-brand bg-white p-6 text-lg print:border-2">
        <p className="text-sm font-bold uppercase tracking-wide text-brand-dark">TechBridge skill card · {card.platformLabel}</p>
        <h3 className="mt-1 text-3xl font-bold">{card.title}</h3>
        <p className="mt-1 text-muted">{card.learnerName ? `${card.learnerName} · ` : ''}{card.date} · Help needed: <strong>{card.assistance}</strong> (confirmed by the volunteer)</p>
        {card.verification === 'draft' && (
          <p className="mt-3 rounded-lg border-2 border-note bg-note-soft p-3 font-bold text-note">DRAFT: these steps have not been verified on a real device yet. Check each one against the real screen.</p>
        )}
        {card.steps.length === 0 ? (
          <p className="mt-4">No approved steps are available for this skill in this mode.</p>
        ) : (
          <ol className="mt-4 space-y-3">
            {card.steps.map((s) => (
              <li key={s.n} className="rounded-xl border border-line p-3">
                <p><span className="font-bold">Step {s.n}.</span> {s.instruction}</p>
                <p className="text-base text-muted">Ask yourself: {s.askYourself}</p>
              </li>
            ))}
          </ol>
        )}
        <h4 className="mt-5 font-bold">Good to remember</h4>
        <ul className="list-disc space-y-1 pl-6">{card.tips.map((t) => <li key={t}>{t}</li>)}</ul>
        <h4 className="mt-5 font-bold">Where this comes from</h4>
        <ul className="list-disc space-y-1 pl-6 text-base">
          {card.sources.map((s) => <li key={s.url}>{s.title}: {s.url} {s.reviewed ? '' : '(not yet reviewed)'}</li>)}
        </ul>
        <p className="mt-4 text-sm text-muted">Completion was reported by the volunteer. TechBridge does not check that the learner succeeded. Experimental student project; not affiliated with Microsoft or Apple.</p>
      </article>
    </section>
  );
}
