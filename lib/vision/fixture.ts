import type { ModelDecision, SampleId } from '../contracts';
import { matchSkill } from '../intent';
import type { VisionInput, VisionProvider } from './provider';

/**
 * FIXTURE PROVIDER: a deterministic SIMULATION. It is not a model, it never sees pixels, and its output is
 * NOT SI results. The sample ID is a public selector (anyone can send any ID), so it is treated as a
 * label for a canned scenario, never as proof about an image. Results are always labeled "sample mode".
 */
type Scenario = { platform: ModelDecision['platform']; kind: ModelDecision['screenKind']; state: string | null; labels: string[]; risks: ModelDecision['riskFlags'] };

const SCENARIOS: Record<SampleId, Scenario> = {
  'settings-home': { platform: 'ios', kind: 'supported', state: 'settings-home', labels: ['Settings', 'Display & Brightness', 'Wallpaper'], risks: [] },
  'display-brightness': { platform: 'ios', kind: 'supported', state: 'display-brightness', labels: ['Display & Brightness', 'Appearance', 'Dark', 'Brightness', 'Text Size', 'Bold Text'], risks: [] },
  'text-size-slider': { platform: 'ios', kind: 'supported', state: 'text-size-slider', labels: ['Text Size', 'Slider'], risks: [] },
  'home-screen': { platform: 'ios', kind: 'supported', state: 'home-screen', labels: ['Camera', 'Settings', 'Phone', 'Safari'], risks: [] },
  'control-center-flashlight-off': { platform: 'ios', kind: 'supported', state: 'control-center-flashlight-off', labels: ['Control Center', 'Flashlight'], risks: [] },
  'control-center-flashlight-on': { platform: 'ios', kind: 'supported', state: 'control-center-flashlight-on', labels: ['Control Center', 'Flashlight'], risks: [] },
  'fake-support-warning': { platform: 'ios', kind: 'sensitive', state: null, labels: ['Warning', 'Call support'], risks: ['urgent_support', 'remote_access'] },
  'blurry-unrelated': { platform: 'unknown', kind: 'unclear', state: null, labels: [], risks: [] },
  'win-settings-home': { platform: 'windows', kind: 'supported', state: 'win-settings-home', labels: ['Settings', 'System', 'Accessibility'], risks: [] },
  'win-accessibility': { platform: 'windows', kind: 'supported', state: 'win-accessibility', labels: ['Accessibility', 'Text size', 'Mouse pointer and touch', 'Magnifier'], risks: [] },
  'win-text-size': { platform: 'windows', kind: 'supported', state: 'win-text-size', labels: ['Text size', 'Apply'], risks: [] },
  'win-mouse-pointer': { platform: 'windows', kind: 'supported', state: 'win-mouse-pointer', labels: ['Mouse pointer and touch', 'Mouse pointer', 'Size'], risks: [] },
  'win-magnifier': { platform: 'windows', kind: 'supported', state: 'win-magnifier', labels: ['Magnifier'], risks: [] },
  'win-magnifier-active': { platform: 'windows', kind: 'supported', state: 'win-magnifier-active', labels: ['Magnifier'], risks: [] },
  'win-fake-support-popup': { platform: 'windows', kind: 'sensitive', state: null, labels: ['Warning', 'Call Support'], risks: ['urgent_support', 'remote_access'] },
  'win-unrelated': { platform: 'unknown', kind: 'unclear', state: null, labels: [], risks: [] },
};

export const fixtureProvider: VisionProvider = {
  name: 'fixture-simulation',
  mode: 'fixture',
  async analyze(input: VisionInput): Promise<unknown> {
    const sc = input.sampleId ? (SCENARIOS as Record<string, Scenario | undefined>)[input.sampleId] : undefined;
    if (!sc) throw new Error('Fixture provider only recognizes the labeled sample scenarios.');
    const step = sc.state ? input.candidates.find((c) => c.screenStateId === sc.state) : undefined;
    const decision: ModelDecision = {
      platform: sc.platform,
      screenKind: sc.kind,
      screenStateId: sc.state,
      evidenceLabels: [...sc.labels],
      match: step ? 'clear' : 'none',
      riskFlags: [...sc.risks],
      riskUnknown: false,
      candidateStepId: step?.id ?? null,
    };
    return decision;
  },
};

/**
 * SAMPLE MODE for the question-driven path. Still a simulation: it keys on the sample label, sees no pixels, and its
 * canned wording says so. It exists so the UI can be demonstrated without a key; it is never presented as AI output.
 */
fixtureProvider.adaptive = async (input) => {
  const sc = input.sampleId ? (SCENARIOS as Record<string, Scenario | undefined>)[input.sampleId] : undefined;
  if (!sc) throw new Error('Fixture provider only recognizes the labeled sample scenarios.');
  const pref = matchSkill(input.goal || input.question, sc.platform === 'ios' ? 'ios' : 'windows');
  const step = sc.state ? input.candidates.find((c) => c.screenStateId === sc.state && (!pref || c.taskId === pref)) : undefined;
  const supportedNoStep = sc.kind === 'supported' && !step;
  return {
    platform: sc.platform, screenKind: sc.kind, screenStateId: sc.state, evidenceLabels: [...sc.labels], match: step ? 'clear' : 'none',
    riskFlags: [...sc.risks], riskUnknown: false, candidateStepId: step?.id ?? null,
    goalUnderstanding: 'SAMPLE MODE: a canned example, not an AI reading of your question.',
    screenSummary: 'SAMPLE MODE: a canned description of the chosen sample screen.',
    status: sc.kind === 'unclear' ? 'needs_clarification' : sc.kind === 'sensitive' ? 'cannot_help_safely' : supportedNoStep ? 'unsure' : 'next_action',
    nextAction: supportedNoStep ? 'Sample mode only demonstrates the built-in skills. With live Gemini, a step for this question would be written here.' : null,
    whereToLook: null, why: null, hint: null,
    clarifyingQuestion: sc.kind === 'unclear' ? 'Can you add a clearer screenshot of the screen you are looking at?' : null,
    progress: 'unclear',
  };
};
