import { ENABLED_TASKS, MODEL_ONLY_GOALS, modelDecisionSchema, type CoachResult, type GoalId, type Platform, type ResultMode, type Step } from './contracts';
import { contentCounts, DEFAULT_CONTENT, getCandidates, getSource, sourceIsUsable, type Content } from './retrieval';
import { decisionIsRisky, screenText, STOP_GUIDANCE } from './safety';
import type { VisionProvider } from './vision/provider';

export type CoachInput = {
  platform: Platform;
  goal: GoalId;
  variant?: 'on' | 'off';
  clarification: string;
  /** Absent in fixture mode: the fixture simulation never sees pixels. */
  image?: { bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' };
  sampleId?: string;
};
export type CoachDeps = {
  provider: VisionProvider;
  /** Allow DRAFT steps. Honored only for the fixture provider; live providers always require verified steps. */
  allowDraftSteps: boolean;
  /** Hard cap on one provider call. Default 30 s. */
  timeoutMs?: number;
  /** Test seam only. Production always uses content/*.json. */
  content?: Content;
};

export const DEFAULT_TIMEOUT_MS = 30_000;

/** Static "learn more" link for Windows stops (an official Microsoft page already in the source allowlist). */
function learnMoreFor(platform: Platform, content: Content): { title: string; url: string } | undefined {
  const src = platform === 'windows' ? getSource('ms-tech-support-scams', content) : undefined;
  return src ? { title: src.title, url: src.url } : undefined;
}
const stop = (mode: ResultMode, reasonCode: string, learnMore?: { title: string; url: string }): CoachResult => ({
  kind: 'stop', mode, reasonCode, reason: STOP_GUIDANCE.reason, guidance: [...STOP_GUIDANCE.guidance], ...(learnMore ? { learnMore } : {}),
});
const clarify = (mode: ResultMode, reasonCode: string, message: string): CoachResult => ({ kind: 'clarify', mode, reasonCode, message });
const errorResult = (mode: ResultMode, message: string): CoachResult => ({ kind: 'error', mode, message });

/** Call the provider with a hard deadline. Any rejection, abort or timeout becomes a thrown error (fail closed). */
async function callWithDeadline(provider: VisionProvider, input: Parameters<VisionProvider['analyze']>[0], ms: number): Promise<unknown> {
  const ctl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => { ctl.abort(); reject(new Error('provider timeout')); }, ms);
  });
  try {
    return await Promise.race([provider.analyze({ ...input, signal: ctl.signal }), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * FINAL GATE. Every condition must hold independently of earlier checks (defense in depth):
 * platform (chosen == step == seen by the model), goal == step task, step is in the retrieved candidate set, recognized screen == step's expected screen,
 * required evidence visible, verification status acceptable for this provider mode, source exists and is usable.
 * Returns a reason code when ineligible, or null when the step may be shown.
 */
export function guideIneligibleReason(args: {
  platform: Platform; modelPlatform: string; goal: GoalId; step: Step; candidates: Step[]; screenStateId: string | null; labels: string[];
  mode: ResultMode; allowDraftSteps: boolean; content?: Content;
}): string | null {
  const { platform, modelPlatform, goal, step, candidates, screenStateId, labels, mode, allowDraftSteps, content = DEFAULT_CONTENT } = args;
  // The platform the volunteer chose, the platform the step belongs to, and the platform the model sees must ALL agree.
  if (step.platform !== platform || modelPlatform !== platform) return 'platform_mismatch';
  if (step.taskId !== goal) return 'goal_mismatch';
  if (!candidates.some((c) => c.id === step.id)) return 'step_not_allowed';
  if (screenStateId !== step.screenStateId) return 'state_mismatch';
  const seen = labels.map((l) => l.toLowerCase());
  if (!step.requiredLabels.every((req) => seen.some((l) => l.includes(req.toLowerCase())))) return 'evidence_missing';
  const verifiedOk = step.status === 'verified';
  const draftOk = step.status === 'draft' && mode === 'fixture' && allowDraftSteps;
  if (!verifiedOk && !draftOk) return 'not_verified';
  if (!sourceIsUsable(step, content)) return 'source_unusable';
  return null;
}

/**
 * Orchestration. Order matters: stop outranks clarify outranks guide.
 * The model never supplies user-facing text; every string returned comes from curated content or static policy.
 * Screenshot text, model-reported labels and typed text are untrusted DATA: they are screened, never obeyed.
 */
export async function runCoach(input: CoachInput, deps: CoachDeps): Promise<CoachResult> {
  const { provider } = deps;
  const mode = provider.mode;
  const content = deps.content ?? DEFAULT_CONTENT;

  // 1. Deterministic precheck of typed text.
  if (screenText(input.clarification).risky) return stop(mode, 'precheck_text');

  // 2. Goal routing that never needs the model.
  if (input.goal === 'suspicious') return stop(mode, 'user_reported_suspicious');
  if (input.goal === 'not-sure') return clarify(mode, 'goal_unknown', 'Pick the one thing the learner wants to do, then add a screenshot.');
  if (!ENABLED_TASKS.includes(input.goal) && !MODEL_ONLY_GOALS.includes(input.goal)) return clarify(mode, 'task_not_available', 'This task is not available in this build yet.');

  // 3. Retrieve approved candidates. Draft steps only ever reach a FIXTURE provider.
  //    "popup-check" has no steps by design: the model looks at the screen and can only lead to stop or clarify.
  const modelOnly = MODEL_ONLY_GOALS.includes(input.goal);
  const allowDraft = deps.allowDraftSteps && provider.mode === 'fixture';
  const candidates = modelOnly ? [] : getCandidates(input.goal, { allowDraft, platform: input.platform, variant: input.variant }, content);
  // With no approved steps the model is STILL asked to look at the screen (empty candidate list), so that a scam
  // screen is recognized and stopped even before any instructions are verified. It can only lead to stop or clarify.
  const noSteps = !modelOnly && candidates.length === 0;

  // 4. Provider call with a hard deadline. Failure is an error, never a guess.
  let raw: unknown;
  try {
    raw = await callWithDeadline(
      provider,
      { platform: input.platform, goal: input.goal, image: input.image, candidates, sampleId: input.sampleId },
      deps.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    );
  } catch {
    return errorResult(mode, 'The screen could not be analyzed. Nothing was changed. Please try again, or use a clearer screenshot.');
  }

  // 5. Strict schema validation. Valid JSON shape is NOT proof the content is right; steps 6-8 check meaning.
  const parsed = modelDecisionSchema.safeParse(raw);
  if (!parsed.success) return clarify(mode, 'invalid_model_output', 'TechBridge could not understand this screen. Try a clearer screenshot.');
  const d = parsed.data;

  // 6. Risk first: ANY risk signal beats any coaching decision, however confident the rest looks.
  if (decisionIsRisky(d)) return stop(mode, 'risk_detected', learnMoreFor(input.platform, content));

  // 6b. Pop-up check never yields coaching. A model that sees nothing alarming is NOT a statement that the screen is safe.
  if (modelOnly) {
    return clarify(mode, 'popup_not_flagged', 'TechBridge did not recognize a known warning sign, but it cannot tell you this screen is safe. If anything feels urgent or unusual, do not click or call anything on it. Ask a trusted person, or contact the company through an official number or website you already know.');
  }

  if (noSteps) {
    const c = contentCounts(content, input.platform);
    return clarify(mode, 'no_verified_steps', `There are no verified steps for this task yet (${c.verified} verified, ${c.draft} draft in this build).`);
  }

  // 7. Abstain unless the decision is internally consistent.
  //    A screen the model positively identifies as another platform never gets a tap (platform mismatch fails safely).
  if (d.platform !== input.platform && d.platform !== 'unknown') return clarify(mode, 'platform_mismatch', 'This screen does not look like the device you selected. Check the device choice and try again.');
  if (d.screenKind !== 'supported') return clarify(mode, 'unsupported_or_unclear', 'This does not look like a screen TechBridge can help with. Try a different screenshot.');
  if (d.match !== 'clear') return clarify(mode, 'ambiguous_match', 'TechBridge is not sure which screen this is. Try a clearer screenshot.');
  const step = candidates.find((s) => s.id === d.candidateStepId);
  if (!step) return clarify(mode, 'step_not_allowed', 'TechBridge could not match this screen to an approved step.');

  // 8. Exact-agreement final gate.
  const why = guideIneligibleReason({
    platform: input.platform, modelPlatform: d.platform, goal: input.goal, step, candidates, screenStateId: d.screenStateId, labels: d.evidenceLabels, mode, allowDraftSteps: deps.allowDraftSteps, content,
  });
  if (why) {
    const msg: Record<string, string> = {
      platform_mismatch: 'This screen does not look like the device you selected. Check the device choice and try again.',
      state_mismatch: 'The screen does not match the expected starting point for this step.',
      evidence_missing: 'The expected labels were not visible. Try a clearer screenshot.',
    };
    return clarify(mode, why, msg[why] ?? 'TechBridge could not match this screen to an approved step.');
  }
  const source = getSource(step.sourceId, content)!;

  // 9. Curated guide. Only static content reaches the user.
  return {
    kind: 'guide', mode, stepId: step.id, instruction: step.instruction, volunteerNote: step.volunteerNote, teachBack: step.teachBack,
    stepVerified: step.status === 'verified',
    source: { title: source.title, url: source.url, reviewedDate: source.reviewedDate },
    humanReviewRequired: true,
  };
}
