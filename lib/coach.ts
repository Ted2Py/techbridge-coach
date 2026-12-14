import { ENABLED_TASKS, modelDecisionSchema, type CoachResult, type GoalId } from './contracts';
import { getCandidates, getSource } from './retrieval';
import { decisionIsRisky, screenText, STOP_GUIDANCE } from './safety';
import type { VisionProvider } from './vision/provider';

export type CoachInput = {
  goal: GoalId;
  clarification: string;
  image: { bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' };
  sampleId?: string;
};
export type CoachDeps = { provider: VisionProvider; allowDraftSteps: boolean };

const stop = (mode: CoachResult['mode'], reasonCode: string): CoachResult => ({
  kind: 'stop', mode, reasonCode, reason: STOP_GUIDANCE.reason, guidance: [...STOP_GUIDANCE.guidance],
});
const clarify = (mode: CoachResult['mode'], reasonCode: string, message: string): CoachResult => ({ kind: 'clarify', mode, reasonCode, message });

/**
 * Orchestration. Order matters: stop outranks clarify outranks guide.
 * The model never supplies user-facing text; every string returned comes from curated content or static policy.
 */
export async function runCoach(input: CoachInput, deps: CoachDeps): Promise<CoachResult> {
  const { provider } = deps;
  const mode = provider.mode;

  // 1. Deterministic precheck of typed text.
  if (screenText(input.clarification).risky) return stop(mode, 'precheck_text');

  // 2. Goal routing that never needs the model.
  if (input.goal === 'suspicious') return stop(mode, 'user_reported_suspicious');
  if (input.goal === 'not-sure') return clarify(mode, 'goal_unknown', 'Pick the one thing the learner wants to do, then add a screenshot.');
  if (!ENABLED_TASKS.includes(input.goal)) {
    return clarify(mode, 'task_not_available', 'This task is not available in this build yet. Only "Make text bigger" is supported right now.');
  }

  // 3. Retrieve approved candidates. No candidates => no fallback to other tasks.
  const candidates = getCandidates(input.goal, { allowDraft: deps.allowDraftSteps && provider.mode === 'fixture' });
  if (candidates.length === 0) return clarify(mode, 'no_verified_steps', 'There are no verified steps for this task yet.');

  // 4. Provider call. Failures are errors, not guesses.
  let raw: unknown;
  try {
    raw = await provider.analyze({ goal: input.goal, image: input.image, candidates, sampleId: input.sampleId });
  } catch {
    return { kind: 'error', mode, message: 'The screen could not be analyzed. Nothing was changed. Please try again, or use a clearer screenshot.' };
  }

  // 5. Strict schema validation of model output.
  const parsed = modelDecisionSchema.safeParse(raw);
  if (!parsed.success) return clarify(mode, 'invalid_model_output', 'TechBridge could not understand this screen. Try a clearer screenshot.');
  const d = parsed.data;

  // 6. Risk first.
  if (decisionIsRisky(d)) return stop(mode, 'risk_detected');

  // 7. Abstain unless everything lines up.
  if (d.screenKind !== 'supported') return clarify(mode, 'unsupported_or_unclear', 'This does not look like a screen TechBridge can help with. Try a different screenshot.');
  if (d.match !== 'clear') return clarify(mode, 'ambiguous_match', 'TechBridge is not sure which screen this is. Try a clearer screenshot.');
  const step = candidates.find((s) => s.id === d.candidateStepId);
  if (!step) return clarify(mode, 'step_not_allowed', 'TechBridge could not match this screen to an approved step.');
  if (d.screenStateId !== step.screenStateId) return clarify(mode, 'state_mismatch', 'The screen does not match the expected starting point for this step.');
  const seen = d.evidenceLabels.map((l) => l.toLowerCase());
  if (!step.requiredLabels.every((req) => seen.some((l) => l.includes(req.toLowerCase())))) {
    return clarify(mode, 'evidence_missing', 'The expected labels were not visible. Try a clearer screenshot.');
  }
  const source = getSource(step.sourceId);
  if (!source) return { kind: 'error', mode, message: 'Source record missing. Please report this bug.' };

  // 8. Curated guide. Only static content reaches the user.
  return {
    kind: 'guide', mode, stepId: step.id, instruction: step.instruction, volunteerNote: step.volunteerNote, teachBack: step.teachBack,
    stepVerified: step.status === 'verified',
    source: { title: source.title, url: source.url, reviewedDate: source.reviewedDate },
    humanReviewRequired: true,
  };
}
