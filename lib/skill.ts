import { DEFAULT_CONTENT, getSource, sourceIsUsable, type Content } from './retrieval';
import type { GoalId, Platform, Source, Step } from './contracts';

/**
 * Practice and skill-card content. EVERYTHING here comes from the curated instruction library (content/steps.json):
 * no model writes any of it. Draft steps are returned only when the caller allows them (fixture/sample mode), the same
 * rule the coach uses, so unverified instructions never appear as approved guidance in a live session.
 */

/** The steps of one skill in the order a learner does them (follows nextScreenStateId, falls back to id order). */
export function stepsForSkill(platform: Platform, goal: GoalId, opts: { allowDraft: boolean; variant?: 'on' | 'off' }, content: Content = DEFAULT_CONTENT): Step[] {
  const pool = content.steps.filter((s) =>
    s.platform === platform && s.taskId === goal && (s.variant === undefined || s.variant === opts.variant) && (s.status === 'verified' || opts.allowDraft) && sourceIsUsable(s, content));
  const targets = new Set(pool.map((s) => s.nextScreenStateId).filter(Boolean));
  const start = pool.find((s) => !targets.has(s.screenStateId));
  const ordered: Step[] = [];
  let cur = start;
  while (cur && !ordered.includes(cur)) { ordered.push(cur); cur = pool.find((s) => s.screenStateId === cur!.nextScreenStateId && !ordered.includes(s)); }
  for (const s of [...pool].sort((a, b) => a.id.localeCompare(b.id))) if (!ordered.includes(s)) ordered.push(s);
  return ordered;
}

/** Progressive hints, from vaguest to full answer. Level 0 means no hint. */
export const HINT_LEVELS = 3;
export function hintFor(step: Step, level: 1 | 2 | 3): string {
  if (level === 1) return `Think about where you are. ${step.expectedScreen} What on this screen looks related to the goal?`;
  if (level === 2) return `Look for the item called "${step.requiredLabels[0]}".`;
  return step.instruction;
}

export type Assistance = 'Independent' | 'With hints' | 'With full help';
/** Suggested level from what actually happened in practice. The volunteer confirms or changes it. */
export function suggestAssistance(hintLevelsUsed: number[]): Assistance {
  if (hintLevelsUsed.every((l) => l === 0)) return 'Independent';
  return hintLevelsUsed.some((l) => l === 3) ? 'With full help' : 'With hints';
}

export const GENERAL_TIPS: Record<Platform, string[]> = {
  windows: [
    'Take your time. Nothing here breaks if you click Back or close the Settings window and start again.',
    'A real Windows or Microsoft message never asks you to call a phone number from a pop-up. If a pop-up scares you, close the window or restart; do not call or click anything on it.',
    'Ask a family member or a library volunteer before installing software someone offers over the phone or on a web page.',
  ],
  ios: [
    'Take your time. You can always tap Back or press the Home button or swipe up to start again.',
    'A real Apple message never asks you to call a phone number from a pop-up. If a warning scares you, close it; do not call or tap anything on it.',
    'Ask a family member or a library volunteer before installing apps someone offers over the phone.',
  ],
};

export type SkillCard = {
  title: string;
  platformLabel: string;
  steps: { n: number; instruction: string; askYourself: string }[];
  tips: string[];
  sources: { title: string; url: string; reviewed: boolean }[];
  verification: 'verified' | 'draft';
  assistance: Assistance | 'Needs more practice' | 'Not assessed';
  date: string;
  learnerName?: string;
};

export function buildSkillCard(args: {
  platform: Platform; platformLabel: string; goal: GoalId; title: string; variant?: 'on' | 'off'; allowDraft: boolean;
  assistance: SkillCard['assistance']; date: string; learnerName?: string; content?: Content;
}): SkillCard {
  const content = args.content ?? DEFAULT_CONTENT;
  const steps = stepsForSkill(args.platform, args.goal, { allowDraft: args.allowDraft, variant: args.variant }, content);
  const srcIds = [...new Set(steps.map((s) => s.sourceId))];
  const sources = srcIds.map((id) => getSource(id, content)).filter((s): s is Source => !!s).map((s) => ({ title: s.title, url: s.url, reviewed: s.reviewedDate !== null }));
  const name = args.learnerName?.trim().slice(0, 30);
  return {
    title: args.title, platformLabel: args.platformLabel,
    steps: steps.map((s, i) => ({ n: i + 1, instruction: s.instruction, askYourself: s.teachBack })),
    tips: GENERAL_TIPS[args.platform],
    sources,
    verification: steps.length > 0 && steps.every((s) => s.status === 'verified') ? 'verified' : 'draft',
    assistance: args.assistance, date: args.date, learnerName: name || undefined,
  };
}
