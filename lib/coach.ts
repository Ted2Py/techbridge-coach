import { ENABLED_TASKS, modelDecisionSchema, type CoachResult, type GoalId, type ResultMode, type Step } from './contracts';
import { contentCounts, DEFAULT_CONTENT, getCandidates, getSource, sourceIsUsable, type Content } from './retrieval';
import { decisionIsRisky, screenText, STOP_GUIDANCE } from './safety';
import type { VisionProvider } from './vision/provider';

export type CoachInput = {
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

const stop = (mode: ResultMode, reasonCode: string): CoachResult => ({
  kind: 'stop', mode, reasonCode, reason: STOP_GUIDANCE.reason, guidance: [...STOP_GUIDANCE.guidance],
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
 * goal == step task, step is in the retrieved candidate set, recognized screen == step's expected screen,
 * required evidence visible, verification status acceptable for this provider mode, source exists and is usable.
 * Returns a reason code when ineligible, or null when the step may be shown.
 */
export function guideIneligibleReason(args: {
  goal: GoalId; step: Step; candidates: Step[]; screenStateId: string | null; labels: string[];
  mode: ResultMode; allowDraftSteps: boolean; content?: Content;
}): string | null {
  const { goal, step, candidates, screenStateId, labels, mode, allowDraftSteps, content = DEFAULT_CONTENT } = args;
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
  if (!ENABLED_TASKS.includes(input.goal)) return clarify(mode, 'task_not_available', 'This task is not available in this build yet.');

  // 3. Retrieve approved candidates. Draft steps only ever reach a FIXTURE provider.
  const allowDraft = deps.allowDraftSteps && provider.mode === 'fixture';
  const candidates = getCandidates(input.goal, { allowDraft, variant: input.variant }, content);
  if (candidates.length === 0) {
    const c = contentCounts(content);
    return clarify(mode, 'no_verified_steps', `There are no verified steps for this task yet (${c.verified} verified, ${c.draft} draft in this build).`);
  }

  // 4. Provider call with a hard deadline. Failure is an error, never a guess.
  let raw: unknown;
  try {
    raw = await callWithDeadline(
      provider,
      { goal: input.goal, image: input.image, candidates, sampleId: input.sampleId },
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
  if (decisionIsRisky(d)) return stop(mode, 'risk_detected');

  // 7. Abstain unless the decision is internally consistent.
  if (d.screenKind !== 'supported') return clarify(mode, 'unsupported_or_unclear', 'This does not look like a screen TechBridge can help with. Try a different screenshot.');
  if (d.match !== 'clear') return clarify(mode, 'ambiguous_match', 'TechBridge is not sure which screen this is. Try a clearer screenshot.');
  const step = candidates.find((s) => s.id === d.candidateStepId);
  if (!step) return clarify(mode, 'step_not_allowed', 'TechBridge could not match this screen to an approved step.');

  // 8. Exact-agreement final gate.
  const why = guideIneligibleReason({
    goal: input.goal, step, candidates, screenStateId: d.screenStateId, labels: d.evidenceLabels, mode, allowDraftSteps: deps.allowDraftSteps, content,
  });
  if (why) {
    const msg: Record<string, string> = {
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
