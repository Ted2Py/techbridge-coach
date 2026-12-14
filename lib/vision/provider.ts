import type { GoalId, ResultMode, Step } from '../contracts';

export type VisionInput = {
  goal: GoalId;
  image: { bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' };
  candidates: Step[];
  /** Only meaningful to the fixture provider. Live providers must ignore it. */
  sampleId?: string;
  signal?: AbortSignal;
};

/**
 * Vendor-neutral boundary. Returns RAW unknown data: the coach validates it with Zod.
 * Providers never produce user-facing instructions, links or completion claims.
 */
export interface VisionProvider {
  readonly name: string;
  readonly mode: ResultMode;
  analyze(input: VisionInput): Promise<unknown>;
}
