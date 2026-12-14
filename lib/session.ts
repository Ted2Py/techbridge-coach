import { DEFAULT_CONTENT, getSource, STEPS, type Content } from './retrieval';
import { hintFor } from './skill';
import type { CoachResult, HistoryItem, Platform } from './contracts';
import type { Mask } from './redaction';

/** One exchange in a coaching session. Status is what the USER reported, never what the screen or AI implied. */
export type Mark = 'pending' | 'done' | 'skipped' | 'unsure';
export type Turn = { id: number; ask: string; result: CoachResult; mark: Mark; hasShot: boolean;
  /** The sanitized picture THIS answer was based on, and its covered areas (fractions 0..1). Used to draw the AI pointer on the right picture only. */
  shotUrl?: string; masks?: Mask[] };

/** verified = curated AND human-verified AND live; draft = curated but unverified or sample-mode simulation; ai = model-written. */
export type Origin = 'verified' | 'draft' | 'ai' | 'private';

/** A normalized "thing to do" taken from a result, whether verified-curated or AI-written. */
export type Action = {
  text: string; whereToLook: string | null; why: string | null; hint: string | null;
  origin: Origin;
  source?: { title: string; url: string; reviewed: boolean };
};

export function actionOf(r: CoachResult, content: Content = DEFAULT_CONTENT): Action | null {
  if (r.kind === 'guide') {
    const step = content.steps.find((s) => s.id === r.stepId);
    const src = step ? getSource(step.sourceId, content) : undefined;
    return {
      text: r.instruction,
      whereToLook: step ? hintFor(step, 2) : null,
      why: null,
      hint: step ? hintFor(step, 1) : null,
      origin: r.stepVerified && r.mode !== 'fixture' && step?.status === 'verified' ? 'verified' : 'draft',
      source: src ? { title: src.title, url: src.url, reviewed: src.reviewedDate !== null } : { title: r.source.title, url: r.source.url, reviewed: r.source.reviewedDate !== null },
    };
  }
  if (r.kind === 'adaptive' && (r.status === 'next_action' || r.status === 'sensitive_pause') && r.nextAction) {
    return { text: r.nextAction, whereToLook: r.whereToLook, why: r.why, hint: r.hint, origin: r.status === 'sensitive_pause' ? 'private' : 'ai' };
  }
  return null;
}

/** What the server is told about the session so far. Displayed-but-unmarked steps count as "unsure", never "done". */
export function historyFor(turns: Turn[]): HistoryItem[] {
  return turns
    .map((t) => ({ a: actionOf(t.result), mark: t.mark }))
    .filter((x): x is { a: Action; mark: Mark } => x.a !== null)
    .slice(-10)
    .map((x) => ({ action: x.a.text.slice(0, 260), status: x.mark === 'done' ? 'done' as const : x.mark === 'skipped' ? 'skipped' as const : 'unsure' as const }));
}

export type CardItem = { n: number; text: string; whereToLook: string | null; why: string | null; origin: Origin; confirmed: boolean };
export type SessionCard = {
  title: string; platformLabel: string; date: string; learnerName?: string;
  confirmed: CardItem[]; suggested: CardItem[];
  sources: { title: string; url: string; reviewed: boolean }[];
  anyAi: boolean;
  anyDraft: boolean;
  assistance: string;
  tips: string[];
};

/** Skill card built from what actually happened. Only steps the user marked done are "confirmed"; everything else is listed as suggested. */
export function buildSessionCard(a: {
  turns: Turn[]; title: string; platform: Platform; platformLabel: string; assistance: string; date: string; learnerName?: string; tips: string[];
}): SessionCard {
  const items: (CardItem & { key: string })[] = [];
  const sources = new Map<string, { title: string; url: string; reviewed: boolean }>();
  for (const t of a.turns) {
    const act = actionOf(t.result);
    if (!act) continue;
    if (t.mark === 'skipped' || t.mark === 'unsure') continue; // tried and did not work: not on the card
    const key = act.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const dup = items.find((i) => i.key === key);
    if (dup) { if (t.mark === 'done') dup.confirmed = true; continue; } // same instruction shown again: one line; confirmed if the user ever confirmed it
    items.push({ n: 0, key, text: act.text, whereToLook: act.whereToLook, why: act.why, origin: act.origin, confirmed: t.mark === 'done' });
    if (act.source) sources.set(act.source.url, act.source);
  }
  const number = (xs: (CardItem & { key: string })[]): CardItem[] => xs.map((x, i) => ({ n: i + 1, text: x.text, whereToLook: x.whereToLook, why: x.why, origin: x.origin, confirmed: x.confirmed }));
  return {
    title: a.title.slice(0, 120), platformLabel: a.platformLabel, date: a.date, learnerName: a.learnerName?.trim().slice(0, 30) || undefined,
    confirmed: number(items.filter((i) => i.confirmed)), suggested: number(items.filter((i) => !i.confirmed)),
    sources: [...sources.values()], anyAi: items.some((i) => i.origin === 'ai'), anyDraft: items.some((i) => i.origin === 'draft'), assistance: a.assistance, tips: a.tips,
  };
}

/** Practice items from the steps the learner confirmed doing. Hints get stronger; the last reveals the step. */
export type PracticeItem = { id: string; hint1: string; hint2: string; answer: string };
export function practiceItems(turns: Turn[]): PracticeItem[] {
  const out: PracticeItem[] = [];
  for (const t of turns) {
    if (t.mark !== 'done') continue;
    const a = actionOf(t.result);
    if (!a || out.some((o) => o.answer === a.text)) continue;
    out.push({
      id: `t${t.id}`,
      hint1: a.hint ?? 'Think about where on the screen this would be.',
      hint2: a.whereToLook ?? 'Look carefully at the screen for the right button or setting.',
      answer: a.text,
    });
  }
  return out;
}

export { STEPS };
