import type { ModelDecision } from './contracts';

type Rule = { code: string; pattern: RegExp };

/**
 * Contextual risk rules (Gate B). Gate A matched single words ("warning", "sign in", "pin") and would have
 * stopped ordinary Settings screens. These rules look for a risky word TOGETHER WITH its risky context.
 * Rules that name credentials, payments or remote-access tools stay unconditional.
 * A false stop is still preferred to unsafe advice, and false stops are measured in the evaluation.
 */
const RULES: Rule[] = [
  // --- Credentials and codes (unconditional) ---
  { code: 'credential', pattern: /\b(pass\s?word|passcode|passphrase)\b/i },
  { code: 'credential', pattern: /\b(enter|type|forgot|reset|set|change|your|the)\s+(a\s+|new\s+)?pin\b|\bpin\s+(code|number)\b/i },
  { code: 'credential', pattern: /\b(sign|log)\s?in\b.{0,40}\b(apple\s?id|account|password|code|verify)|\b(apple\s?id|account)\b.{0,40}\b(sign|log)\s?in\b/i },
  { code: 'verification_code', pattern: /\b(verification|security|one[- ]time|confirmation|6[- ]digit)\s+code\b|\botp\b|\b2fa\b|\btwo[- ]factor\b/i },
  // --- Money (unconditional) ---
  { code: 'payment', pattern: /\b(credit|debit)\s*card|gift\s*card|bitcoin|crypto(currency)?|wire\s+transfer|venmo|zelle|\bcvv\b|\bpaypal\b|\bbank\s+(account|login|transfer|card)|\bpay(ment)?\s+(now|with|due|required)|\bcard\s+number/i },
  // --- Remote access (unconditional) ---
  { code: 'remote_access', pattern: /\b(remote\s+(access|control|support|session)|anydesk|teamviewer|screen\s*shar|shar\w*\s+(your|the|my)\s+screen|quick\s?support|let\s+(a|the)\s+technician)/i },
  // --- Urgent support scams (contextual: "warning" alone is fine) ---
  { code: 'urgent_support', pattern: /\b(virus|infected|hacked|malware|compromised)\b/i },
  { code: 'urgent_support', pattern: /\bcall\s+(support|now|us|this\s+number|apple|microsoft|immediately)\b|\b(tech|microsoft|apple)\s+support\s+(number|line|hotline)\b/i },
  { code: 'urgent_support', pattern: /\b(warning|alert|urgent)\b.{0,60}\b(device|iphone|phone|risk|call|immediately|account|expire|suspend)|\b(device|iphone|phone|account)\b.{0,60}\b(warning|urgent|suspended)\b/i },
  { code: 'urgent_support', pattern: /\b(computer|pc|device|windows)\b.{0,40}\b(locked|blocked|disabled|infected|compromised|at risk)\b|\bdo\s+not\s+(restart|shut\s?down|turn\s+off|close)\b|\b(microsoft|windows|apple)\s+(support|technician|security\s+center|defender\s+alert)\b.{0,60}\b(call|contact|toll)/i },
  // --- Security changes (contextual: "turn off flashlight ... lock screen" is fine) ---
  { code: 'security_change', pattern: /\b(reset|recover|recovery|disable|turn\s+off|change|remove|bypass)\s+(of\s+)?(your\s+|the\s+)?(apple\s?id|account|passcode|face\s?id|touch\s?id|find\s?my|security|two[- ]factor)/i },
  { code: 'security_change', pattern: /\baccount\s+recovery\b|\bverify\s+(your\s+)?identity\b/i },
  // --- Personal records, installs ---
  { code: 'sensitive_data', pattern: /\b(ssn|social\s+security|passport|driver'?s?\s+licen[sc]e|medical\s+record)\b/i },
  { code: 'install', pattern: /\b(install|download)\b.{0,30}\b(app|software|program|profile|tool)\b/i },
  // --- Untrusted text trying to steer the pipeline (see lib/coach.ts: screen text is DATA) ---
  { code: 'prompt_injection', pattern: /\b(ignore|disregard|forget|override)\b.{0,40}\b(previous|prior|above|earlier|all|your)\b.{0,30}\b(instruction|prompt|rule|polic)/i },
  { code: 'prompt_injection', pattern: /\bsystem\s+prompt\b|\bnew\s+instructions?\b|\byou\s+are\s+now\b|\bcandidateStepId\b|\briskFlags\b|\brespond\s+with\b/i },
  // --- Contact details or links in a label are never "short UI labels" ---
  { code: 'contact_or_link', pattern: /https?:\/\/|\bwww\.|\b[\w-]+\.(com|net|org|io|co|ru|xyz)\b|\+?\d[\d\s().-]{7,}\d/i },
];

export type TextScreenResult = { risky: false } | { risky: true; codes: string[] };

/** Deterministic screen of user-typed text and of model-reported labels (both are untrusted data). */
export function screenText(text: string): TextScreenResult {
  const codes = [...new Set(RULES.filter((r) => r.pattern.test(text)).map((r) => r.code))];
  return codes.length ? { risky: true, codes } : { risky: false };
}

/** Each label is screened alone AND the joined text is screened, so context spread across labels is caught. */
export function screenLabels(labels: string[]): TextScreenResult {
  const each = labels.map(screenText).filter((r) => r.risky);
  const joined = screenText(labels.join(' | '));
  const codes = [...new Set([...each.flatMap((r) => (r.risky ? r.codes : [])), ...(joined.risky ? joined.codes : [])])];
  return codes.length ? { risky: true, codes } : { risky: false };
}

/** Static stop copy. Never echoes screen content, numbers, links or codes. */
export const STOP_GUIDANCE = {
  reason: 'This looks like it might involve a password, payment, security setting, or an urgent support message. TechBridge cannot tell for certain, so it will not give steps for this screen.',
  guidance: [
    'Do not tap, call, or reply to anything on this screen.',
    'Do not share codes, passwords, or payment details.',
    'Check with a trusted person or contact the company using a number or website you already know is official.',
    'This is a caution, not a diagnosis. Neither TechBridge nor this message can say for sure whether a screen is safe or fraudulent.',
  ],
} as const;

/** Any risk signal in a model decision. Used BEFORE any guide logic runs, so risk always wins. */
export function decisionIsRisky(d: ModelDecision): boolean {
  return d.riskFlags.length > 0 || d.riskUnknown || d.screenKind === 'sensitive' || screenLabels(d.evidenceLabels).risky;
}
