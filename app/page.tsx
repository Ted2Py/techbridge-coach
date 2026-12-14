'use client';

import { useEffect, useRef, useState } from 'react';
import { CoachResultView, ModeBadge, type UiMode } from '@/components/coach-result';
import { PrivacyShield, type Sanitized } from '@/components/privacy-shield';
import { TeachBack } from '@/components/teach-back';
import { buildAnalyzeForm } from '@/lib/client-form';
import { ENABLED_TASKS, GOAL_IDS, GOAL_LABELS, LIMITS, type CoachResult, type GoalId } from '@/lib/contracts';

type Phase = 'goal' | 'shield' | 'result' | 'teachback';
type Mode = UiMode;

const STEPS: { id: Phase; label: string }[] = [
  { id: 'goal', label: 'Goal' }, { id: 'shield', label: 'Screenshot' }, { id: 'result', label: 'Coach' }, { id: 'teachback', label: 'Teach-back' },
];

export default function Home() {
  const [phase, setPhase] = useState<Phase>('goal');
  const [goal, setGoal] = useState<GoalId>('text-size');
  const [variant, setVariant] = useState<'on' | 'off'>('on');
  const [stepCounts, setStepCounts] = useState<{ verified: number; draft: number } | null>(null);
  const [clarification, setClarification] = useState('');
  const [mode, setMode] = useState<Mode>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CoachResult | null>(null);
  const [lastGuide, setLastGuide] = useState<Extract<CoachResult, { kind: 'guide' }> | null>(null);
  const [stepsShown, setStepsShown] = useState(0);
  const [shieldKey, setShieldKey] = useState(0);
  const [notice, setNotice] = useState('');
  const [shotUrl, setShotUrl] = useState<string | null>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    fetch('/api/mode').then((r) => r.json()).then((d: { mode: Mode; steps: { verified: number; draft: number } }) => { setMode(d.mode); setStepCounts(d.steps); }).catch(() => setMode('unavailable'));
  }, []);

  // Move focus to the step heading when the step CHANGES (not on first load, which would skip the skip-link).
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    headingRef.current?.focus();
  }, [phase]);

  // Hold the sanitized image only in memory; revoke the URL whenever it is replaced, cleared, or the page unmounts.
  useEffect(() => () => { if (shotUrl) URL.revokeObjectURL(shotUrl); }, [shotUrl]);

  function restart() {
    setShotUrl(null);
    setPhase('goal'); setResult(null); setLastGuide(null); setStepsShown(0); setClarification(''); setNotice(''); setShieldKey((k) => k + 1);
  }
  function nextScreenshot(message: string) {
    setShotUrl(null); setNotice(message); setResult(null); setShieldKey((k) => k + 1); setPhase('shield');
  }

  async function analyze(s: Sanitized) {
    setBusy(true); setNotice('');
    setShotUrl(URL.createObjectURL(s.blob));
    const fd = buildAnalyzeForm({
      mode: mode === 'fixture' || mode === 'local' || mode === 'gemini' ? mode : 'fixture',
      goal, variant: goal === 'flashlight' ? variant : undefined, clarification, sampleId: s.sampleId, sanitized: s.blob,
    });
    const errMode = mode === 'local' || mode === 'gemini' ? mode : 'fixture';
    try {
      const res = await fetch('/api/analyze', { method: 'POST', body: fd });
      const data = (await res.json()) as CoachResult | { kind: 'invalid'; message: string };
      const r: CoachResult = data.kind === 'invalid' ? { kind: 'error', mode: errMode, message: data.message } : data;
      setResult(r);
      if (r.kind === 'guide') { setLastGuide(r); setStepsShown((n) => n + 1); }
    } catch {
      setResult({ kind: 'error', mode: errMode, message: 'Could not reach the server. Check your connection and try again.' });
    } finally { setBusy(false); setPhase('result'); }
  }

  const idx = STEPS.findIndex((s) => s.id === phase);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-2xl font-bold tracking-tight text-brand-dark">TechBridge Coach</p>
          <p className="text-muted">Help someone learn, not just fix their phone.</p>
        </div>
        <ModeBadge mode={mode} />
      </header>

      <nav aria-label="Progress" className="mb-6">
        <ol className="flex flex-wrap gap-2">
          {STEPS.map((s, i) => (
            <li key={s.id} aria-current={i === idx ? 'step' : undefined}
              className={`rounded-full border-2 px-4 py-1 text-sm font-bold ${i === idx ? 'border-brand bg-brand text-white' : i < idx ? 'border-brand text-brand-dark' : 'border-line text-muted'}`}>
              {i + 1}. {s.label}{i < idx && <span className="sr-only"> (done)</span>}
            </li>
          ))}
        </ol>
      </nav>

      <main id="main" className={phase === 'result' ? '' : 'max-w-3xl'}>
        <div ref={headingRef} tabIndex={-1} className="sr-only" aria-live="polite">
          {phase === 'goal' && 'Step 1: choose a goal'}{phase === 'shield' && 'Step 2: add a screenshot'}{phase === 'result' && (busy ? 'Analyzing' : 'Step 3: coaching result ready')}{phase === 'teachback' && 'Step 4: teach-back'}
        </div>

        {phase === 'goal' && (
          <section aria-labelledby="goal-h" className="space-y-5">
            <div className="rounded-xl border-2 border-line bg-card p-4">
              <p className="font-bold">Before you start</p>
              <ul className="mt-1 list-disc space-y-1 pl-6 text-muted">
                <li>TechBridge is an <strong>experimental</strong> assistant. You check every suggestion against the real screen.</li>
                <li>The learner does the tapping. You guide.</li>
                <li>Screenshots can contain private information. You will cover it before anything is analyzed.</li>
              </ul>
            </div>
            <h2 id="goal-h" className="text-2xl font-bold">What does the learner want to do?</h2>
            <fieldset>
              <legend className="sr-only">Goal</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {GOAL_IDS.map((g) => {
                  const enabled = ENABLED_TASKS.includes(g) || g === 'suspicious' || g === 'not-sure';
                  return (
                    <label key={g} className={`flex min-h-14 items-center gap-3 rounded-xl border-2 px-4 ${goal === g ? 'border-brand bg-brand-soft' : 'border-line bg-card'} ${enabled ? 'cursor-pointer' : 'opacity-60'}`}>
                      <input type="radio" name="goal" className="h-5 w-5" disabled={!enabled} checked={goal === g} onChange={() => setGoal(g)} />
                      <span>{GOAL_LABELS[g]}{!enabled && <span className="block text-sm text-muted">Coming in a later build</span>}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {goal === 'flashlight' && (
              <fieldset className="card">
                <legend className="px-1 font-bold">What should the flashlight do?</legend>
                <div className="mt-1 flex gap-4">
                  {(['on', 'off'] as const).map((v) => (
                    <label key={v} className="flex min-h-12 items-center gap-2"><input type="radio" name="variant" className="h-5 w-5" checked={variant === v} onChange={() => setVariant(v)} /> Turn it {v}</label>
                  ))}
                </div>
              </fieldset>
            )}
            <div>
              <label htmlFor="clar" className="font-bold">Anything else to add? (optional)</label>
              <input id="clar" className="field mt-1" maxLength={LIMITS.maxClarificationChars} value={clarification} onChange={(e) => setClarification(e.target.value)} />
              <p className="text-sm text-muted">Up to {LIMITS.maxClarificationChars} characters. Do not type names, numbers or passwords.</p>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => setPhase('shield')}>Continue to screenshot</button>
          </section>
        )}

        {phase === 'shield' && (
          <div className="space-y-4">
            {notice && <p role="status" className="rounded-xl border-2 border-info bg-info-soft p-3 text-info">{notice}</p>}
            <PrivacyShield key={shieldKey} onAnalyze={analyze} busy={busy} mode={mode} />
            <button type="button" className="btn" onClick={restart}>Start over</button>
          </div>
        )}

        {phase === 'result' && result && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            <CoachResultView result={result} />
            <div className="flex flex-wrap gap-2" role="group" aria-label="Next actions">
              {result.kind === 'guide' && (<>
                <button type="button" className="btn btn-primary" onClick={() => nextScreenshot('Add a new screenshot of what the learner sees now. TechBridge never assumes the last step worked.')}>Learner tried it</button>
                <button type="button" className="btn" onClick={() => nextScreenshot('Sorry about that. Add a new screenshot, or go back and check the goal.')}>Not the same screen</button>
                <button type="button" className="btn" onClick={() => setPhase('teachback')}>Goal achieved</button>
              </>)}
              {(result.kind === 'clarify' || result.kind === 'error') && (
                <button type="button" className="btn btn-primary" onClick={() => nextScreenshot('Try a different or clearer screenshot.')}>Try another screenshot</button>
              )}
              <button type="button" className="btn" onClick={restart}>Start over</button>
            </div>
            {result.kind === 'guide' && <p className="text-sm text-muted">&ldquo;Goal achieved&rdquo; is your report. TechBridge does not verify that the task worked.</p>}
          </div>
          {shotUrl && (
            <aside aria-label="Sanitized screenshot that was analyzed" className="lg:sticky lg:top-4 lg:self-start">
              <p className="mb-2 font-bold">Screen that was analyzed</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={shotUrl} alt="The sanitized screenshot that was analyzed" className="max-h-[560px] w-auto max-w-full rounded-xl border border-line" />
              <p className="mt-2 text-sm text-muted">Shown from this browser&rsquo;s memory only. It disappears when you continue or start over.</p>
            </aside>
          )}
          </div>
        )}

        {phase === 'teachback' && (
          <TeachBack
            prompt={lastGuide?.teachBack ?? 'Can you show me how you did that?'}
            task={GOAL_LABELS[goal]} stepsShown={stepsShown} mode={lastGuide?.mode ?? 'fixture'} onRestart={restart}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-line pt-4 text-sm text-muted">
        {stepCounts && <p className="mb-1">Instruction content: {stepCounts.verified} verified on a device, {stepCounts.draft} draft.</p>}
        <p>Experimental student project. Not affiliated with or endorsed by Apple or any local program. Screenshots are processed in memory and are not stored by TechBridge. The analysis service you use has its own policies.</p>
      </footer>
    </div>
  );
}
