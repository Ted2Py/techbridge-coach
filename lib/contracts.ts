import { z } from 'zod';

export const PLATFORMS = ['ios', 'windows'] as const;
export type Platform = (typeof PLATFORMS)[number];
export const PLATFORM_LABELS: Record<Platform, string> = { ios: 'iPhone', windows: 'Windows 11' };

export const GOAL_IDS = [
  'text-size', 'bold-text', 'brightness', 'dark-mode', 'flashlight',
  'win-text-size', 'win-pointer-size', 'win-magnifier',
  'popup-check', 'suspicious', 'not-sure',
] as const;
export type GoalId = (typeof GOAL_IDS)[number];

/** Which platforms a goal makes sense on. A goal outside the selected platform is rejected by the server. */
export const GOAL_PLATFORMS: Record<GoalId, readonly Platform[]> = {
  'text-size': ['ios'], 'bold-text': ['ios'], brightness: ['ios'], 'dark-mode': ['ios'], flashlight: ['ios'],
  'win-text-size': ['windows'], 'win-pointer-size': ['windows'], 'win-magnifier': ['windows'],
  'popup-check': ['ios', 'windows'], suspicious: ['ios', 'windows'], 'not-sure': ['ios', 'windows'],
};

/** Goals where the model looks at the screen but there is NO coaching step: it can only lead to stop or clarify. */
export const MODEL_ONLY_GOALS: readonly GoalId[] = ['popup-check'];

/** Tasks that actually have curated steps in this build (all five are DRAFT until verified on a device). */
export const ENABLED_TASKS: readonly GoalId[] = ['text-size', 'bold-text', 'brightness', 'dark-mode', 'flashlight', 'win-text-size', 'win-pointer-size', 'win-magnifier'];

export const GOAL_LABELS: Record<GoalId, string> = {
  'text-size': 'Make text bigger',
  'bold-text': 'Turn on bold text',
  brightness: 'Adjust brightness',
  'dark-mode': 'Switch to Dark Mode',
  flashlight: 'Turn the flashlight on or off',
  'win-text-size': 'Make text bigger',
  'win-pointer-size': 'Make the mouse pointer bigger',
  'win-magnifier': 'Turn on and use Magnifier',
  'popup-check': 'Check a pop-up or warning on the screen',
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
  'win-settings-home', 'win-accessibility', 'win-text-size', 'win-mouse-pointer', 'win-magnifier', 'win-magnifier-active',
  'win-fake-support-popup', 'win-unrelated',
] as const;
export type SampleId = (typeof SAMPLE_IDS)[number];

export const requestFieldsSchema = z
  .object({
    platform: z.enum(PLATFORMS),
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
  })
  .refine((v) => GOAL_PLATFORMS[v.goal].includes(v.platform), { message: 'goal does not belong to this platform', path: ['goal'] });
export type RequestFields = z.infer<typeof requestFieldsSchema>;

// ---------- Model output (spec section 4.3) ----------
export const RISK_FLAGS = [
  'credential', 'verification_code', 'payment', 'remote_access',
  'urgent_support', 'sensitive_data', 'security_change', 'other',
] as const;

export const modelDecisionSchema = z.strictObject({
  /** Which operating system the model believes it sees. Must agree with the selected platform or no guide is shown. */
  platform: z.enum(['ios', 'windows', 'other', 'unknown']),
  screenKind: z.enum(['supported', 'unsupported', 'unclear', 'sensitive']),
  screenStateId: z.string().max(64).nullable(),
  evidenceLabels: z.array(z.string().max(60)).max(12),
  match: z.enum(['clear', 'ambiguous', 'none']),
  riskFlags: z.array(z.enum(RISK_FLAGS)).max(8),
  riskUnknown: z.boolean(),
  candidateStepId: z.string().max(80).nullable(),
});
export type ModelDecision = z.infer<typeof modelDecisionSchema>;

// ---------- Adaptive coaching (model writes the text; clearly labeled AI-generated, never "verified") ----------
/** sensitive_pause: a legitimate private step (sign-in, password or code entry). The learner does it themselves; the session continues. */
export const ADAPTIVE_STATUS = ['next_action', 'needs_clarification', 'looks_complete', 'cannot_help_safely', 'unsure', 'sensitive_pause'] as const;
const t = (n: number) => z.string().max(n);
/** Optional pointer at one element: box = [ymin, xmin, ymax, xmax] on a 0..1000 scale of the screenshot. Validated by lib/spotlight.ts. */
export const targetSchema = z.object({ box: z.array(z.number()).length(4), label: t(60) });
export type Target = { box: [number, number, number, number]; label: string };
export const adaptiveOutputSchema = modelDecisionSchema.extend({
  target: targetSchema.nullable().optional(),
  goalUnderstanding: t(240),
  screenSummary: t(240),
  status: z.enum(ADAPTIVE_STATUS),
  nextAction: t(260).nullable(),
  whereToLook: t(240).nullable(),
  why: t(240).nullable(),
  hint: t(240).nullable(),
  clarifyingQuestion: t(240).nullable(),
  /** What the screenshot suggests about the learner's progress. A guess from pixels, never proof. */
  progress: z.enum(['not_started', 'in_progress', 'looks_complete', 'unclear']),
});
export type AdaptiveOutput = z.infer<typeof adaptiveOutputSchema>;

export const HISTORY_STATUS = ['done', 'skipped', 'unsure'] as const;
/** Bounded conversation carried between turns (no storage; the browser re-sends it). Never images. */
export const contextItemSchema = z.object({ role: z.enum(['user', 'coach']), text: t(300) });
export type ContextItem = z.infer<typeof contextItemSchema>;
export const historyItemSchema = z.object({ action: t(260), status: z.enum(HISTORY_STATUS) });
export type HistoryItem = z.infer<typeof historyItemSchema>;

export const PLATFORM_CHOICES = ['auto', ...PLATFORMS] as const;
export const coachRequestSchema = z.object({
  platform: z.enum(PLATFORM_CHOICES),
  question: z.string().trim().min(1).max(500),
  /** The learner's ORIGINAL goal (first question of the session). Sent with every follow-up. */
  goal: z.string().trim().max(500).optional(),
  history: z.array(historyItemSchema).max(10),
  context: z.array(contextItemSchema).max(14).default([]),
  sampleId: z.enum(SAMPLE_IDS).optional(),
  consent: z.literal('true'),
});
export type CoachRequest = z.infer<typeof coachRequestSchema>;

// ---------- Curated content ----------
/** Source links may only point at these official support sites. */
export const SOURCE_HOSTS: readonly string[] = ['support.apple.com', 'support.microsoft.com'];

export const sourceSchema = z.object({
  id: z.string(),
  title: z.string(),
  platform: z.enum(PLATFORMS),
  url: z.url().refine((u) => new URL(u).protocol === 'https:' && SOURCE_HOSTS.includes(new URL(u).hostname), {
    message: 'Source URLs must be https on an allowlisted host',
  }),
  reviewedDate: z.string().nullable(),
  versionNotes: z.string(),
});
export type Source = z.infer<typeof sourceSchema>;

export const stepSchema = z
  .object({
  id: z.string(),
  platform: z.enum(PLATFORMS),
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
      /** Present when the guide was chosen through the question-driven path. */
      goalUnderstanding?: string;
      screenSummary?: string;
      platform?: Platform;
      /** AI-estimated location of the element to use, on the screenshot of THIS turn. Never present when unsure or stopped. */
      target?: Target;
    }
  | {
      kind: 'adaptive';
      mode: ResultMode;
      /** Always true here: this text was written by the AI model and has NOT been verified by a person. */
      aiGenerated: true;
      verified: false;
      status: (typeof ADAPTIVE_STATUS)[number];
      goalUnderstanding: string;
      screenSummary: string;
      nextAction: string | null;
      whereToLook: string | null;
      why: string | null;
      hint: string | null;
      clarifyingQuestion: string | null;
      progress: 'not_started' | 'in_progress' | 'looks_complete' | 'unclear';
      platform: Platform;
      target?: Target;
      /** Diagnostic reason codes for the safety decision. Codes only, never screen or user text. */
      signals?: string[];
    }
  | { kind: 'stop'; mode: ResultMode; reasonCode: string; signals?: string[]; reason: string; guidance: string[]; learnMore?: { title: string; url: string } }
  | { kind: 'clarify'; mode: ResultMode; reasonCode: string; signals?: string[]; message: string }
  | { kind: 'error'; mode: ResultMode; message: string };
