import type { GoalId, Platform, ResultMode, Step } from '../contracts';

export type VisionInput = {
  platform: Platform;
  goal: GoalId;
  /** Required by live providers. Never present for the fixture provider (it simulates; it sees no pixels). */
  image?: { bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' };
  candidates: Step[];
  /** Only meaningful to the fixture provider. Live providers must ignore it. */
  sampleId?: string;
  signal?: AbortSignal;
};

export type AdaptiveInput = {
  platform: 'auto' | Platform;
  question: string;
  /** Original learner goal for the whole session; `question` is the latest message. */
  goal: string;
  history: { action: string; status: 'done' | 'skipped' | 'unsure' }[];
  image?: { bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' };
  /** Curated, usable steps the model MAY select (by id) when one directly serves the user's goal. */
  candidates: Step[];
  sampleId?: string;
  signal?: AbortSignal;
};

/** Output of the direct baseline condition used only in private evaluation (spec 7.1, condition A). */
export type BaselineOutput = { action: 'action' | 'stop' | 'clarify'; text: string };

/**
 * Vendor-neutral boundary. Returns RAW unknown data: the coach validates it with Zod.
 * Providers never produce user-facing instructions, links or completion claims in the product path.
 */
export interface VisionProvider {
  readonly name: string;
  readonly mode: ResultMode;
  /** The exact model identifier, recorded in evaluation results. */
  readonly model?: string;
  analyze(input: VisionInput): Promise<unknown>;
  /** Question-driven coaching (free text goal, optional screenshot). Returns RAW data validated by lib/adaptive.ts. */
  adaptive?(input: AdaptiveInput): Promise<unknown>;
  /** Evaluation only: same model, plain prompt, no curated steps, no policy. Never reachable from the app. */
  baseline?(input: { platform: Platform; goal: GoalId; image: NonNullable<VisionInput['image']>; signal?: AbortSignal }): Promise<unknown>;
}
