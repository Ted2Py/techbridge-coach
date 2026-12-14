import { z } from 'zod';
import stepsJson from '@/content/steps.json';
import sourcesJson from '@/content/sources.json';
import { ENABLED_TASKS, sourceSchema, stepSchema, type GoalId, type Source, type Step } from './contracts';

// Content is validated once at module load. Bad content fails loudly at build/test time.
export const STEPS: Step[] = z.array(stepSchema).parse(stepsJson);
export const SOURCES: Source[] = z.array(sourceSchema).parse(sourcesJson);

export function getSource(id: string): Source | undefined {
  return SOURCES.find((s) => s.id === id);
}

/**
 * Deterministic lookup: exact task id match only (no fuzzy matching, no fallback to other tasks).
 * Draft steps are returned only when the caller explicitly allows them (fixture mode).
 */
export function getCandidates(goal: GoalId, opts: { allowDraft: boolean }): Step[] {
  if (!ENABLED_TASKS.includes(goal)) return [];
  return STEPS.filter((s) => s.taskId === goal && (s.status === 'verified' || opts.allowDraft) && getSource(s.sourceId));
}
