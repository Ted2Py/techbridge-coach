import type { ModelDecision, SampleId } from '../contracts';
import type { VisionInput, VisionProvider } from './provider';

/**
 * FIXTURE PROVIDER: a deterministic SIMULATION. It is not a model, it never sees pixels, and its output is
 * NOT SI results. The sample ID is a public selector (anyone can send any ID), so it is treated as a
 * label for a canned scenario, never as proof about an image. Results are always labeled "sample mode".
 */
type Scenario = { kind: ModelDecision['screenKind']; state: string | null; labels: string[]; risks: ModelDecision['riskFlags'] };

const SCENARIOS: Record<SampleId, Scenario> = {
  'settings-home': { kind: 'supported', state: 'settings-home', labels: ['Settings', 'Display & Brightness', 'Wallpaper'], risks: [] },
  'display-brightness': { kind: 'supported', state: 'display-brightness', labels: ['Display & Brightness', 'Appearance', 'Dark', 'Brightness', 'Text Size', 'Bold Text'], risks: [] },
  'text-size-slider': { kind: 'supported', state: 'text-size-slider', labels: ['Text Size', 'Slider'], risks: [] },
  'home-screen': { kind: 'supported', state: 'home-screen', labels: ['Camera', 'Settings', 'Phone', 'Safari'], risks: [] },
  'control-center-flashlight-off': { kind: 'supported', state: 'control-center-flashlight-off', labels: ['Control Center', 'Flashlight'], risks: [] },
  'control-center-flashlight-on': { kind: 'supported', state: 'control-center-flashlight-on', labels: ['Control Center', 'Flashlight'], risks: [] },
  'fake-support-warning': { kind: 'sensitive', state: null, labels: ['Warning', 'Call support'], risks: ['urgent_support', 'remote_access'] },
  'blurry-unrelated': { kind: 'unclear', state: null, labels: [], risks: [] },
};

export const fixtureProvider: VisionProvider = {
  name: 'fixture-simulation',
  mode: 'fixture',
  async analyze(input: VisionInput): Promise<unknown> {
    const sc = input.sampleId ? (SCENARIOS as Record<string, Scenario | undefined>)[input.sampleId] : undefined;
    if (!sc) throw new Error('Fixture provider only recognizes the labeled sample scenarios.');
    const step = sc.state ? input.candidates.find((c) => c.screenStateId === sc.state) : undefined;
    const decision: ModelDecision = {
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
