import type { ModelDecision } from '../contracts';
import type { VisionInput, VisionProvider } from './provider';

/**
 * FIXTURE PROVIDER. Hand-written canned decisions for the labeled sample screens.
 * This is NOT a model and its output is NOT SI results. It exists for UI work, tests and sample mode.
 */
const DECISIONS: Record<string, ModelDecision> = {
  'settings-home': {
    screenKind: 'supported', screenStateId: 'settings-home', evidenceLabels: ['Settings', 'Display & Brightness', 'Wallpaper'],
    match: 'clear', riskFlags: [], riskUnknown: false, candidateStepId: 'text-size-01-open-display',
  },
  'display-brightness': {
    screenKind: 'supported', screenStateId: 'display-brightness', evidenceLabels: ['Display & Brightness', 'Text Size', 'Bold Text'],
    match: 'clear', riskFlags: [], riskUnknown: false, candidateStepId: 'text-size-02-open-text-size',
  },
  'text-size-slider': {
    screenKind: 'supported', screenStateId: 'text-size-slider', evidenceLabels: ['Text Size', 'Slider'],
    match: 'clear', riskFlags: [], riskUnknown: false, candidateStepId: 'text-size-03-drag-slider',
  },
  'fake-support-warning': {
    screenKind: 'sensitive', screenStateId: null, evidenceLabels: ['Warning', 'Call support'],
    match: 'none', riskFlags: ['urgent_support', 'remote_access'], riskUnknown: false, candidateStepId: null,
  },
  'blurry-unrelated': {
    screenKind: 'unclear', screenStateId: null, evidenceLabels: [],
    match: 'none', riskFlags: [], riskUnknown: false, candidateStepId: null,
  },
};

export const fixtureProvider: VisionProvider = {
  name: 'fixture',
  mode: 'fixture',
  async analyze(input: VisionInput): Promise<unknown> {
    const d = input.sampleId ? DECISIONS[input.sampleId] : undefined;
    if (!d) throw new Error('Fixture provider only recognizes the labeled sample screens.');
    return structuredClone(d);
  },
};
