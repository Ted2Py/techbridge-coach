'use client';

import { useEffect, useRef, useState } from 'react';
import { CoachResultView, ModeBadge, type UiMode } from '@/components/coach-result';
import { PrivacyShield, type Sanitized } from '@/components/privacy-shield';
import { Practice } from '@/components/practice';
import { SkillCardView } from '@/components/skill-card';
import { TeachBack, type Outcome } from '@/components/teach-back';
import { matchSkill } from '@/lib/intent';
import { buildSkillCard, stepsForSkill, suggestAssistance, type SkillCard } from '@/lib/skill';
import { buildAnalyzeForm } from '@/lib/client-form';
import { ENABLED_TASKS, GOAL_IDS, GOAL_LABELS, GOAL_PLATFORMS, LIMITS, MODEL_ONLY_GOALS, PLATFORMS, PLATFORM_LABELS, type CoachResult, type GoalId, type Platform } from '@/lib/contracts';

type Phase = 'goal' | 'shield' | 'result' | 'practice' | 'teachback' | 'card';
type Mode = UiMode;

const STEPS: { id: Phase; label: string }[] = [
  { id: 'goal', label: 'Goal' }, { id: 'shield', label: 'Screenshot' }, { id: 'result', label: 'Coach' }, { id: 'practice', label: 'Practice' }, { id: 'teachback', label: 'Confirm' }, { id: 'card', label: 'Take home' },
];

export default function Home() {
  const [phase, setPhase] = useState<Phase>('goal');
  const [platform, setPlatform] = useState<Platform>('windows');
  const [goal, setGoal] = useState<GoalId>('win-text-size');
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
  const [hintLevels, setHintLevels] = useState<number[]>([]);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [learnerName, setLearnerName] = useState('');
  const [say, setSay] = useState('');
  const [suggestion, setSuggestion] = useState<{ goal: GoalId | null } | null>(null);
  const [saved, setSaved] = useState<{ platform: Platform; goal: GoalId; variant: 'on' | 'off'; stepsShown: number } | null>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  // Stale-result protection: every new session action bumps the epoch; a response is applied only if its epoch is still current.
  const epoch = useRef(0);
  const inflight = useRef<AbortController | null>(null);

  useEffect(() => {
    fetch('/api/mode').then((r) => r.json()).then((d: { mode: Mode; steps: { verified: number; draft: number } }) => { setMode(d.mode); setStepCounts(d.steps); }).catch(() => setMode('unavailable'));
  }, []);

  // In-session progress only (this tab, no accounts): the skill, device and how far coaching got. Never images.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('tb-progress');
      if (raw) { const o = JSON.parse(raw); if (o && (o.platform === 'ios' || o.platform === 'windows') && GOAL_IDS.includes(o.goal) && o.stepsShown > 0) queueMicrotask(() => setSaved(o)); }
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    if (stepsShown > 0) { try { sessionStorage.setItem('tb-progress', JSON.stringify({ platform, goal, variant, stepsShown })); } catch { /* ignore */ } }
  }, [platform, goal, variant, stepsShown]);

  // Move focus to the step heading when the step CHANGES (not on first load, which would skip the skip-link).
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    headingRef.current?.focus();
  }, [phase]);

  // Hold the sanitized image only in memory; revoke the URL whenever it is replaced, cleared, or the page unmounts.
  useEffect(() => () => { if (shotUrl) URL.revokeObjectURL(shotUrl); }, [shotUrl]);

  function invalidateInflight() {
    epoch.current += 1;
    inflight.current?.abort();
    inflight.current = null;
    setBusy(false);
  }

  function choosePlatform(p: Platform) {
    setPlatform(p);
    setGoal(GOAL_IDS.find((g) => ENABLED_TASKS.includes(g) && GOAL_PLATFORMS[g].includes(p))!);
  }

  function restart() {
    invalidateInflight();
    try { sessionStorage.removeItem('tb-progress'); } catch { /* ignore */ }
    setSaved(null); setHintLevels([]); setOutcome(null); setSay(''); setSuggestion(null);
    setShotUrl(null);
    setPhase('goal'); setResult(null); setLastGuide(null); setStepsShown(0); setClarification(''); setNotice(''); setShieldKey((k) => k + 1);
  }
  function nextScreenshot(message: string) {
    invalidateInflight();
    setShotUrl(null); setNotice(message); setResult(null); setShieldKey((k) => k + 1); setPhase('shield');
  }

  function resume() {
    if (!saved) return;
    setPlatform(saved.platform); setGoal(saved.goal); setVariant(saved.variant); setStepsShown(saved.stepsShown);
    setSaved(null); setNotice('Welcome back. Add the learner\u2019s current screen to continue. Earlier screenshots are never kept.'); setPhase('shield');
  }
  function findSkill() {
    const g = matchSkill(say, platform);
    setSuggestion({ goal: g });
  }

  const allowDraftPractice = (lastGuide?.mode ?? mode ?? 'fixture') === 'fixture';
  const skillSteps = stepsForSkill(platform, goal, { allowDraft: allowDraftPractice, variant: goal === 'flashlight' ? variant : undefined });
  const assistanceFor = (o: Outcome | null): SkillCard['assistance'] =>
    o === 'Independent' ? 'Independent' : o === 'With a hint' ? 'With hints' : o === 'Needs more practice' ? 'Needs more practice' : 'Not assessed';
  const card = buildSkillCard({
    platform, platformLabel: PLATFORM_LABELS[platform], goal, title: GOAL_LABELS[goal], variant: goal === 'flashlight' ? variant : undefined,
    allowDraft: allowDraftPractice, assistance: assistanceFor(outcome), date: new Date().toISOString().slice(0, 10), learnerName,
  });

  async function analyze(s: Sanitized) {
    invalidateInflight();
    const mine = epoch.current;
    const ctl = new AbortController();
    inflight.current = ctl;
    setBusy(true); setNotice('');
    setShotUrl(URL.createObjectURL(s.blob));
    const fd = buildAnalyzeForm({
      mode: mode === 'fixture' || mode === 'local' || mode === 'gemini' ? mode : 'fixture',
      platform, goal, variant: goal === 'flashlight' ? variant : undefined, clarification, sampleId: s.sampleId, sanitized: s.blob,
    });
    const errMode = mode === 'local' || mode === 'gemini' ? mode : 'fixture';
    let r: CoachResult;
    try {
      const res = await fetch('/api/analyze', { method: 'POST', body: fd, signal: ctl.signal });
      const data = (await res.json()) as CoachResult | { kind: 'invalid'; message: string };
      r = data.kind === 'invalid' ? { kind: 'error', mode: errMode, message: data.message } : data;
    } catch {
      r = { kind: 'error', mode: errMode, message: 'Could not reach the server. Check your connection and try again.' };
    }
    if (mine !== epoch.current) return; // the volunteer started over or moved on: drop this stale answer
    inflight.current = null;
    setResult(r);
    if (r.kind === 'guide') { setLastGuide(r); setStepsShown((n) => n + 1); }
    setBusy(false); setPhase('result');
  }

  const idx = STEPS.findIndex((s) => s.id === phase);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-3">
          <svg aria-hidden="true" width="44" height="44" viewBox="0 0 44 44"><rect width="44" height="44" rx="12" fill="#0e5a63" /><path d="M7 29c5-10 25-10 30 0" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" /><path d="M13 29v-6M22 29v-9M31 29v-6" stroke="#ffd36b" strokeWidth="3.5" strokeLinecap="round" /></svg>
          <div>
            <p className="text-2xl font-bold tracking-tight text-brand-dark">TechBridge Coach</p>
            <p className="text-muted">Help someone learn, not just fix their phone.</p>
          </div>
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

      <main id="main" className={phase === 'result' ? '' : 'max-w-4xl'}>
        <div ref={headingRef} tabIndex={-1} className="sr-only" aria-live="polite">
          {phase === 'goal' && 'Step 1: choose a goal'}{phase === 'shield' && 'Step 2: add a screenshot'}{phase === 'result' && (busy ? 'Analyzing' : 'Step 3: coaching result ready')}{phase === 'teachback' && 'Step 5: confirm'}{phase === 'practice' && 'Step 4: practice'}{phase === 'card' && 'Step 6: take-home skill card'}
        </div>

        {phase === 'goal' && (
          <section aria-labelledby="goal-h" className="space-y-5">
            <p className="text-lg">TechBridge helps a learner <strong>learn a skill</strong>, then practice it, then take it home on a card. It is an <strong>experimental</strong> assistant: check every suggestion against the real screen. The learner does the clicking. Cover private information before anything is analyzed.</p>
            {saved && (
              <div role="status" className="rounded-xl border-2 border-info bg-info-soft p-4">
                <p className="font-bold">A session from this tab is still here: {PLATFORM_LABELS[saved.platform]}, {GOAL_LABELS[saved.goal]}.</p>
                <button type="button" className="btn mt-2" onClick={resume}>Resume that session</button>
              </div>
            )}
            <h2 id="goal-h" className="text-2xl font-bold">What device is the learner using?</h2>
            <fieldset>
              <legend className="sr-only">Device</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {PLATFORMS.map((p) => (
                  <label key={p} className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 font-bold ${platform === p ? 'border-brand bg-brand-soft' : 'border-line bg-card'}`}>
                    <input type="radio" name="platform" className="h-5 w-5" checked={platform === p} onChange={() => choosePlatform(p)} />
                    {PLATFORM_LABELS[p]}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="card space-y-2">
              <label htmlFor="say" className="font-bold">Or say it in the learner&rsquo;s own words</label>
              <div className="flex flex-wrap gap-2">
                <input id="say" className="field max-w-md" maxLength={120} value={say} onChange={(e) => { setSay(e.target.value); setSuggestion(null); }} placeholder="for example: the words are too small" />
                <button type="button" className="btn" onClick={findSkill} disabled={!say.trim()}>Find the skill</button>
              </div>
              {suggestion && (suggestion.goal ? (
                <p role="status">This looks like <strong>{GOAL_LABELS[suggestion.goal]}</strong>. <button type="button" className="btn ml-2" onClick={() => { setGoal(suggestion.goal!); setSuggestion(null); }}>Use this skill</button></p>
              ) : (
                <p role="status">TechBridge does not have a skill for that yet. Please choose one from the list above. Nothing is invented.</p>
              ))}
              <p className="text-sm text-muted">Matched with simple word rules to the skills TechBridge already has. No AI writes the instructions. Do not type names or numbers.</p>
            </div>
            <h3 className="text-xl font-bold">What does the learner want to do?</h3>
            <fieldset>
              <legend className="sr-only">Goal</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {GOAL_IDS.filter((g) => GOAL_PLATFORMS[g].includes(platform)).map((g) => (
                  <label key={g} className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 ${goal === g ? 'border-brand bg-brand-soft' : 'border-line bg-card'}`}>
                    <input type="radio" name="goal" className="h-5 w-5" checked={goal === g} onChange={() => setGoal(g)} />
                    <span>{GOAL_LABELS[g]}{MODEL_ONLY_GOALS.includes(g) && <span className="block text-sm text-muted">TechBridge looks at the screen for warning signs</span>}</span>
                  </label>
                ))}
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
            <button type="button" className="btn btn-primary" onClick={() => setPhase('shield')}>Continue to screenshot</button>
            <details className="text-muted">
              <summary className="min-h-11 cursor-pointer py-2 font-bold text-ink">Add a note (optional)</summary>
            <div>
              <label htmlFor="clar" className="font-bold">Anything else to add? (optional)</label>
              <input id="clar" className="field mt-1" maxLength={LIMITS.maxClarificationChars} value={clarification} onChange={(e) => setClarification(e.target.value)} />
              <p className="text-sm text-muted">Up to {LIMITS.maxClarificationChars} characters. Do not type names, numbers or passwords.</p>
            </div>
            </details>

          </section>
        )}

        {phase === 'shield' && (
          <div className="space-y-4">
            {notice && <p role="status" className="rounded-xl border-2 border-info bg-info-soft p-3 text-info">{notice}</p>}
            <PrivacyShield key={shieldKey} onAnalyze={analyze} busy={busy} mode={mode} platform={platform} />
            <button type="button" className="btn" onClick={restart}>Start over</button>
          </div>
        )}

        {phase === 'result' && result && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            {result.kind === 'guide' && <p className="text-sm font-bold text-brand-dark">Coaching step {stepsShown} in this session · {GOAL_LABELS[goal]}</p>}
            <CoachResultView result={result} />
            <div className="flex flex-wrap gap-2" role="group" aria-label="Next actions">
              {result.kind === 'guide' && (<>
                <button type="button" className="btn btn-primary" onClick={() => nextScreenshot('Add a new screenshot of what the learner sees now. TechBridge never assumes the last step worked.')}>Learner tried it</button>
                <button type="button" className="btn" onClick={() => nextScreenshot('Sorry about that. Add a new screenshot, or go back and check the goal.')}>Not the same screen</button>
                <button type="button" className="btn" onClick={() => { setHintLevels([]); setPhase('practice'); }}>Ready for practice</button>
              </>)}
              {(result.kind === 'clarify' || result.kind === 'error') && (
                <button type="button" className="btn btn-primary" onClick={() => nextScreenshot('Try a different or clearer screenshot.')}>Try another screenshot</button>
              )}
              <button type="button" className="btn" onClick={restart}>Start over</button>
            </div>
            {result.kind === 'guide' && <p className="text-sm text-muted">Next is practice with less help. TechBridge cannot see the real screen during practice, so you confirm the result yourself.</p>}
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

        {phase === 'practice' && (
          <Practice steps={skillSteps} taskLabel={GOAL_LABELS[goal]} onBack={() => setPhase('result')} onDone={(h) => { setHintLevels(h); setPhase('teachback'); }} />
        )}

        {phase === 'teachback' && (
          <TeachBack
            prompt={lastGuide?.teachBack ?? 'Can you show me how you did that?'}
            task={`${PLATFORM_LABELS[platform]}: ${GOAL_LABELS[goal]}`} stepsShown={stepsShown} mode={lastGuide?.mode ?? 'fixture'} onRestart={restart}
            onOutcome={setOutcome} onCard={() => setPhase('card')}
            suggested={hintLevels.length ? suggestAssistance(hintLevels) : undefined} hintsUsed={hintLevels.filter((l) => l > 0).length}
          />
        )}

        {phase === 'card' && (
          <div className="space-y-4">
            <SkillCardView card={card} name={learnerName} onName={setLearnerName} />
            <div className="flex flex-wrap gap-2 print:hidden"><button type="button" className="btn" onClick={() => setPhase('teachback')}>Back</button><button type="button" className="btn btn-primary" onClick={restart}>Start a new session</button></div>
          </div>
        )}
      </main>

      <footer className="mt-12 border-t border-line pt-4 text-sm text-muted">
        {stepCounts && <p className="mb-1">Instruction content: {stepCounts.verified} verified on a device, {stepCounts.draft} draft.</p>}
        <p>Experimental student project. Not affiliated with or endorsed by Apple, Microsoft, Google or any local program. Screenshots are processed in memory and are not stored by TechBridge. The analysis service you use has its own policies.</p>
      </footer>
    </div>
  );
}
