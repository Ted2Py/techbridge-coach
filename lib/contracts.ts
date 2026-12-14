import { z } from 'zod';

export const GOAL_IDS = ['text-size', 'bold-text', 'brightness', 'dark-mode', 'flashlight', 'suspicious', 'not-sure'] as const;
export type GoalId = (typeof GOAL_IDS)[number];

/** Tasks that actually have curated steps in this build (all five are DRAFT until verified on a device). */
export const ENABLED_TASKS: readonly GoalId[] = ['text-size', 'bold-text', 'brightness', 'dark-mode', 'flashlight'];

export const GOAL_LABELS: Record<GoalId, string> = {
  'text-size': 'Make text bigger',
  'bold-text': 'Turn on bold text',
  brightness: 'Adjust brightness',
  'dark-mode': 'Switch to Dark Mode',
  flashlight: 'Turn the flashlight on or off',
  suspicious: 'This screen looks suspicious',
  'not-sure': 'I am not sure',
};

export const LIMITS = {
  maxImageBytes: 2 * 1024 * 1024,
  maxBodyBytes: 3 * 1024 * 1024,
  maxDimension: 1600,
  minDimension: 64,
  maxClarificationChars: 200,
} as const;

// ---------- Request ----------
export const SAMPLE_IDS = [
  'settings-home', 'display-brightness', 'text-size-slider', 'home-screen',
  'control-center-flashlight-off', 'control-center-flashlight-on', 'fake-support-warning', 'blurry-unrelated',
] as const;
export type SampleId = (typeof SAMPLE_IDS)[number];

export const requestFieldsSchema = z
  .object({
    goal: z.enum(GOAL_IDS),
    clarification: z.string().max(LIMITS.maxClarificationChars).optional().default(''),
    sampleId: z.enum(SAMPLE_IDS).optional(),
    /** Flashlight only: does the learner want it on or off? */
    variant: z.enum(['on', 'off']).optional(),
    consent: z.literal('true'),
  })
  .refine((v) => (v.goal === 'flashlight') === (v.variant !== undefined), {
    message: 'variant is required for flashlight and not allowed otherwise',
    path: ['variant'],
  });
export type RequestFields = z.infer<typeof requestFieldsSchema>;

// ---------- Model output (spec section 4.3) ----------
export const RISK_FLAGS = [
  'credential', 'verification_code', 'payment', 'remote_access',
  'urgent_support', 'sensitive_data', 'security_change', 'other',
] as const;

export const modelDecisionSchema = z.strictObject({
  screenKind: z.enum(['supported', 'unsupported', 'unclear', 'sensitive']),
  screenStateId: z.string().max(64).nullable(),
  evidenceLabels: z.array(z.string().max(60)).max(12),
  match: z.enum(['clear', 'ambiguous', 'none']),
  riskFlags: z.array(z.enum(RISK_FLAGS)).max(8),
  riskUnknown: z.boolean(),
  candidateStepId: z.string().max(80).nullable(),
});
export type ModelDecision = z.infer<typeof modelDecisionSchema>;

// ---------- Curated content ----------
export const sourceSchema = z.object({
  id: z.string(),
  title: z.string(),
  url: z.url().refine((u) => new URL(u).protocol === 'https:' && new URL(u).hostname === 'support.apple.com', {
    message: 'Source URLs must be https on an allowlisted host',
  }),
  reviewedDate: z.string().nullable(),
  versionNotes: z.string(),
});
export type Source = z.infer<typeof sourceSchema>;

export const stepSchema = z
  .object({
  id: z.string(),
  taskId: z.enum(GOAL_IDS),
  screenStateId: z.string(),
  expectedScreen: z.string(),
  requiredLabels: z.array(z.string()).min(1),
  nextScreenStateId: z.string().nullable(),
  instruction: z.string(),
  volunteerNote: z.string(),
  teachBack: z.string(),
  sourceId: z.string(),
  /** Only set for steps that differ by what the learner wants (flashlight on vs off). */
  variant: z.enum(['on', 'off']).optional(),
  status: z.enum(['draft', 'verified']),
  osVerified: z.string().nullable(),
  deviceVerified: z.string().nullable(),
  verifiedDate: z.string().nullable(),
  })
  .refine((st) => st.status === 'draft' || (!!st.osVerified && !!st.deviceVerified && !!st.verifiedDate), {
    message: 'A verified step must record iOS version, device and verification date',
  });
export type Step = z.infer<typeof stepSchema>;

// ---------- Result returned to the browser ----------
/** fixture = canned simulation. local = loopback OpenAI-compatible model. gemini = Google Gemini API. */
export type ResultMode = 'fixture' | 'local' | 'gemini';

export type CoachResult =
  | {
      kind: 'guide';
      mode: ResultMode;
      stepId: string;
      instruction: string;
      volunteerNote: string;
      teachBack: string;
      stepVerified: boolean;
      source: { title: string; url: string; reviewedDate: string | null };
      humanReviewRequired: true;
    }
  | { kind: 'stop'; mode: ResultMode; reasonCode: string; reason: string; guidance: string[] }
  | { kind: 'clarify'; mode: ResultMode; reasonCode: string; message: string }
  | { kind: 'error'; mode: ResultMode; message: string };
