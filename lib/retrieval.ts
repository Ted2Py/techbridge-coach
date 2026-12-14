import { z } from 'zod';
import stepsJson from '@/content/steps.json';
import sourcesJson from '@/content/sources.json';
import { ENABLED_TASKS, sourceSchema, stepSchema, type GoalId, type Platform, type Source, type Step } from './contracts';

// Content is validated once at module load. Bad content fails loudly at build/test time.
export const STEPS: Step[] = z.array(stepSchema).parse(stepsJson);
export const SOURCES: Source[] = z.array(sourceSchema).parse(sourcesJson);

/** Injectable content so tests can exercise VERIFIED steps without touching the real (all-draft) content files. */
export type Content = { steps: Step[]; sources: Source[] };
export const DEFAULT_CONTENT: Content = { steps: STEPS, sources: SOURCES };

export function getSource(id: string, content: Content = DEFAULT_CONTENT): Source | undefined {
  return content.sources.find((s) => s.id === id);
}

/**
 * Deterministic lookup: exact task id match only (no fuzzy matching, no fallback to other tasks).
 * Draft steps are returned only when the caller explicitly allows them (fixture mode).
 */
export function getCandidates(goal: GoalId, opts: { allowDraft: boolean; platform: Platform; variant?: 'on' | 'off' }, content: Content = DEFAULT_CONTENT): Step[] {
  if (!ENABLED_TASKS.includes(goal)) return [];
  return content.steps.filter(
    (s) =>
      s.taskId === goal &&
      s.platform === opts.platform &&
      (s.variant === undefined || s.variant === opts.variant) &&
      (s.status === 'verified' || opts.allowDraft) &&
      sourceIsUsable(s, content),
  );
}

/** A step is only usable with an existing source; a verified step also needs a reviewed source. */
export function sourceIsUsable(step: Step, content: Content = DEFAULT_CONTENT): boolean {
  const src = getSource(step.sourceId, content);
  if (!src || src.platform !== step.platform) return false; // a source from another platform can never back a step
  return step.status === 'draft' || src.reviewedDate !== null;
}

export function contentCounts(content: Content = DEFAULT_CONTENT, platform?: Platform) {
  const steps = platform ? content.steps.filter((s) => s.platform === platform) : content.steps;
  return { verified: steps.filter((s) => s.status === 'verified').length, draft: steps.filter((s) => s.status === 'draft').length };
}
