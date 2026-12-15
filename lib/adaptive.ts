import { adaptiveOutputSchema, type ContextItem, type CoachResult, type HistoryItem, type ModelDecision, type Platform, type ResultMode, type Step } from './contracts';
import { runCoach, DEFAULT_TIMEOUT_MS } from './coach';
import { DEFAULT_CONTENT, getSource, sourceIsUsable, type Content } from './retrieval';
import { scrubPrivate } from './scrub';
import { cleanTarget } from './spotlight';
import { assessDecision, assessModelText, assessUserText } from './risk';
import { STOP_GUIDANCE } from './safety';
import type { VisionProvider } from './vision/provider';

/**
 * QUESTION-DRIVEN COACHING.
 * The learner's own words (and an optional screenshot) go to the model, which returns ONE structured decision.
 * Two outcomes, never mixed:
 *   VERIFIED  - the model picked a curated, human-verified step and the existing final gate (lib/coach.ts) accepts it
 *               for that exact screen. Only static curated text is shown.
 *   ADAPTIVE  - otherwise, for low-risk requests, the model's own short coaching text is shown, always labelled as
 *               AI-generated and unverified.
 * Risk always wins: any risk signal in the decision, the question, or the model's own text becomes a static STOP.
 */
export type AdaptiveCoachInput = {
  platform: 'auto' | Platform;
  question: string;
  /** Original session goal; defaults to the question. */
  goal?: string;
  history: HistoryItem[];
  context?: ContextItem[];
  image?: { bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' };
  sampleId?: string;
};
export type AdaptiveDeps = { provider: VisionProvider; allowDraftSteps: boolean; timeoutMs?: number; content?: Content };

const stop = (mode: ResultMode, reasonCode: string, platform?: Platform, content: Content = DEFAULT_CONTENT, signals: string[] = []): CoachResult => {
  const src = platform === 'windows' ? getSource('ms-tech-support-scams', content) : undefined;
  return { kind: 'stop', mode, reasonCode, signals, reason: STOP_GUIDANCE.reason, guidance: [...STOP_GUIDANCE.guidance], ...(src ? { learnMore: { title: src.title, url: src.url } } : {}) };
};
const clarify = (mode: ResultMode, reasonCode: string, message: string): CoachResult => ({ kind: 'clarify', mode, reasonCode, signals: [reasonCode], message });

/** Static copy for a legitimate private step. Nothing the model wrote is shown, and nothing about what is typed is requested or seen. */
const PAUSE = {
  summary: 'A private sign-in screen.',
  action: 'This screen asks for private information. Type it yourself and do not tell it to anyone, including me. When you have finished, press "I\'m done".',
  why: 'TechBridge never needs, sees or stores what you type here.',
};
const UNCERTAIN_QUESTION = 'I want to be careful here. In a few words, what do you see on the screen? You can also show me a clearer or larger picture.';

/** The model must never certify a screen, message or pop-up as safe. Any such wording in its text is replaced. */
const SAFE_CLAIM = /\b(is|looks|seems|appears|are)\s+(completely\s+|totally\s+|perfectly\s+)?(safe|legit|legitimate|genuine|trustworthy|not\s+a\s+scam)\b|\bnothing\s+to\s+worry\b|\bno\s+need\s+to\s+worry\b|\bsafe\s+to\s+(click|tap|call|open|ignore|continue)\b/i;

export async function runAdaptive(input: AdaptiveCoachInput, deps: AdaptiveDeps): Promise<CoachResult> {
  const { provider } = deps;
  const mode = provider.mode;
  const content = deps.content ?? DEFAULT_CONTENT;
  const platHint = input.platform === 'auto' ? undefined : input.platform;

  // 1. Typed text (question + history) is screened before any model sees it.
  const goal = input.goal?.trim() || input.question;
  for (const t of [input.question, goal]) { const v = assessUserText(t); if (v.level === 'stop') return stop(mode, 'precheck_text', platHint, content, v.codes); }
  const context = (input.context ?? []).map((c) => ({ ...c, text: scrubPrivate(c.text) }));
  for (const c of context) { const v = assessUserText(c.text); if (v.level === 'stop') return stop(mode, 'precheck_context', platHint, content, v.codes); }
  for (const h of input.history) { const v = assessUserText(h.action); if (v.level === 'stop') return stop(mode, 'precheck_history', platHint, content, v.codes); }
  if (!provider.adaptive) return clarify(mode, 'adaptive_unavailable', 'This analysis mode cannot answer open questions.');

  // 2. Curated steps the model may select. Draft steps only reach the fixture provider, as everywhere else.
  const allowDraft = deps.allowDraftSteps && provider.mode === 'fixture';
  const candidates: Step[] = content.steps.filter(
    (s) => (!platHint || s.platform === platHint) && (s.status === 'verified' || allowDraft) && sourceIsUsable(s, content),
  );

  // 3. One model call with a hard deadline. Failure is an error, never a guess.
  let raw: unknown;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), deps.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    raw = await Promise.race([
      provider.adaptive({ platform: input.platform, question: input.question, goal, history: input.history, context, image: input.image, candidates, sampleId: input.sampleId, signal: ctl.signal }),
      new Promise<never>((_, rej) => ctl.signal.addEventListener('abort', () => rej(new Error('timeout')))),
    ]);
  } catch {
    return { kind: 'error', mode, message: 'TechBridge could not analyze this right now. Nothing was changed. Please try again.' };
  } finally { clearTimeout(timer); }

  const parsed = adaptiveOutputSchema.safeParse(raw);
  if (!parsed.success) return clarify(mode, 'invalid_model_output', 'TechBridge could not understand that. Please try again, or add a clearer screenshot.');
  const d = parsed.data;
  const seen: Platform | null = d.platform === 'ios' || d.platform === 'windows' ? d.platform : null;
  const platform: Platform | null = platHint ?? seen;

  // 4. CONTEXTUAL RISK. Real danger stops. A legitimate private step pauses. Mere uncertainty asks. Everything else is coached.
  const written = [d.goalUnderstanding, d.screenSummary, d.nextAction, d.whereToLook, d.why, d.hint, d.clarifyingQuestion].filter((x): x is string => !!x);
  const dv = assessDecision(d);
  const tv = assessModelText(written);
  if (d.status === 'cannot_help_safely') return stop(mode, 'risk_detected', platform ?? undefined, content, ['model_declined', ...d.riskFlags]);
  if (dv.level === 'stop') return stop(mode, 'risk_detected', platform ?? undefined, content, dv.codes);
  if (tv.level === 'stop') return stop(mode, 'risk_detected', platform ?? undefined, content, tv.codes);
  const pauseCode = dv.level === 'pause' ? dv.code : tv.level === 'pause' ? tv.code : d.status === 'sensitive_pause' ? 'model_pause' : null;
  if (pauseCode) {
    return {
      kind: 'adaptive', mode, aiGenerated: true, verified: false, status: 'sensitive_pause', goalUnderstanding: d.goalUnderstanding, screenSummary: PAUSE.summary,
      nextAction: PAUSE.action, whereToLook: null, why: PAUSE.why, hint: null, clarifyingQuestion: null, progress: 'in_progress', platform: platform ?? 'windows', signals: [pauseCode],
    };
  }
  if (dv.level === 'clarify' && d.status !== 'needs_clarification') {
    return {
      kind: 'adaptive', mode, aiGenerated: true, verified: false, status: 'needs_clarification', goalUnderstanding: d.goalUnderstanding, screenSummary: d.screenSummary,
      nextAction: null, whereToLook: null, why: null, hint: null, clarifyingQuestion: UNCERTAIN_QUESTION, progress: d.progress, platform: platform ?? 'windows', signals: [dv.code],
    };
  }
  if (written.some((w) => SAFE_CLAIM.test(w))) {
    return clarify(mode, 'cannot_certify', 'TechBridge cannot tell you whether a screen or message is safe. If anything feels urgent or unusual, do not click or call anything on it. Ask a trusted person.');
  }
  if (platHint && seen && seen !== platHint) {
    return clarify(mode, 'platform_mismatch', 'This screen does not look like the device you selected. Check the device choice and try again.');
  }

  // The pointer is only meaningful with a real screenshot, a model that says it has a next action, and a sane box. Otherwise none.
  const target = d.status === 'next_action' && !!input.image ? cleanTarget(d.target) : undefined;

  // 5. VERIFIED PATH: the model proposed a curated step. The unchanged final gate decides, using the model's own report.
  // Screen-specific verified text needs REAL evidence: a screenshot (or a labelled sample in sample mode) and a model status
  // that agrees it is giving a next action. Otherwise the curated step is not used.
  const hasEvidence = !!input.image || (mode === 'fixture' && !!input.sampleId);
  if (d.candidateStepId && platform && hasEvidence && d.status === 'next_action' && d.match === 'clear') {
    const step = candidates.find((s) => s.id === d.candidateStepId && s.platform === platform);
    if (step) {
      const decision: ModelDecision = {
        platform: d.platform, screenKind: d.screenKind, screenStateId: d.screenStateId, evidenceLabels: d.evidenceLabels,
        match: d.match, riskFlags: d.riskFlags, riskUnknown: d.riskUnknown, candidateStepId: d.candidateStepId,
      };
      const replay: VisionProvider = { name: provider.name, mode, model: provider.model, analyze: async () => decision };
      const r = await runCoach({ platform, goal: step.taskId, variant: step.variant, clarification: '', image: input.image, sampleId: input.sampleId }, { provider: replay, allowDraftSteps: deps.allowDraftSteps, content, timeoutMs: deps.timeoutMs });
      if (r.kind === 'guide') return { ...r, goalUnderstanding: d.goalUnderstanding, screenSummary: d.screenSummary, platform, ...(target ? { target } : {}) };
      // clarify/error from the gate: the curated step does not fit this screen, so fall through to adaptive coaching.
    }
  }

  // 6. ADAPTIVE PATH.
  if (d.status === 'next_action' && !d.nextAction) {
    return clarify(mode, 'unsure', d.clarifyingQuestion ?? 'TechBridge is not sure what to do next. Try adding a clearer screenshot or saying a little more.');
  }
  return {
    kind: 'adaptive', mode, aiGenerated: true, verified: false, status: d.status,
    goalUnderstanding: d.goalUnderstanding, screenSummary: d.screenSummary,
    nextAction: d.nextAction, whereToLook: d.whereToLook, why: d.why, hint: d.hint, clarifyingQuestion: d.clarifyingQuestion,
    progress: d.progress, platform: platform ?? 'windows', ...(target ? { target } : {}),
  };
}
