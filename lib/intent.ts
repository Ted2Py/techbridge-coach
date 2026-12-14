import { ENABLED_TASKS, GOAL_PLATFORMS, type GoalId, type Platform } from './contracts';

/**
 * Maps a learner's own words to ONE supported skill by plain keyword rules. No model is involved, nothing is generated,
 * and the volunteer must confirm the suggestion. Unknown requests return null ("not supported yet"), never a guess.
 */
const RULES: { goal: GoalId; any: RegExp[] }[] = [
  { goal: 'win-magnifier', any: [/magnif/i, /zoom (in|the screen)/i, /enlarge (the )?(screen|part)/i] },
  { goal: 'win-pointer-size', any: [/(mouse|cursor|pointer|arrow)/i] },
  { goal: 'win-text-size', any: [/(text|words|font|letters|writing|small|read)/i] },
  { goal: 'popup-check', any: [/pop-?up/i, /warning/i, /virus/i, /alert/i, /scam/i, /locked/i, /call (this|the) number/i] },
  { goal: 'flashlight', any: [/flash ?light|torch/i] },
  { goal: 'dark-mode', any: [/dark( mode)?/i] },
  { goal: 'bold-text', any: [/bold/i] },
  { goal: 'brightness', any: [/bright|dim|too dark|screen light/i] },
  { goal: 'text-size', any: [/(text|words|font|letters|writing|small|read)/i] },
];

export function matchSkill(request: string, platform: Platform): GoalId | null {
  const t = request.trim().slice(0, 200);
  if (!t) return null;
  for (const r of RULES) {
    if (!GOAL_PLATFORMS[r.goal].includes(platform)) continue;
    if (!ENABLED_TASKS.includes(r.goal) && r.goal !== 'popup-check') continue;
    if (r.any.some((re) => re.test(t))) return r.goal;
  }
  return null;
}
