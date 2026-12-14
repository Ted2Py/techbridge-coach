import type { ModelDecision } from './contracts';

type Rule = { code: string; pattern: RegExp };

// Deliberately broad: a false stop is preferable to unsafe advice (spec 5). False stops must be measured in evaluation.
const RULES: Rule[] = [
  { code: 'credential', pattern: /\b(pass\s?word|passcode|passphrase|apple\s?id|sign[- ]?in|log[- ]?in|2fa|two[- ]factor|pin\b)/i },
  { code: 'verification_code', pattern: /\b(verification|security|one[- ]time|otp)\s+code|\bcode\b.*\b(text|sent|sms)/i },
  { code: 'payment', pattern: /\b(credit|debit)\s*card|\bbank\b|\bpay(ment|pal)?\b|gift\s*card|bitcoin|crypto|wire\s+transfer|venmo|zelle|\bcvv\b/i },
  { code: 'remote_access', pattern: /\b(remote\s+(access|control|support)|anydesk|teamviewer|screen\s*shar|quick\s?support)/i },
  { code: 'urgent_support', pattern: /\b(virus|infected|hacked|call\s+(support|now|us)|tech\s+support|microsoft\s+support|apple\s+support\s+(number|line)|warning|urgent)/i },
  { code: 'security_change', pattern: /\b(reset|recover(y)?|unlock|disable|turn\s+off)\b.*\b(account|security|passcode|face\s?id|find\s?my|lock)/i },
  { code: 'sensitive_data', pattern: /\b(ssn|social\s+security|passport|driver'?s?\s+licen[sc]e|medical\s+record)/i },
  { code: 'install', pattern: /\b(install|download)\b.*\b(app|software|program|profile)/i },
];

export type TextScreenResult = { risky: false } | { risky: true; codes: string[] };

/** Deterministic screen of user-typed text (goal clarification) and model-reported labels. */
export function screenText(text: string): TextScreenResult {
  const codes = RULES.filter((r) => r.pattern.test(text)).map((r) => r.code);
  return codes.length ? { risky: true, codes } : { risky: false };
}

export function screenLabels(labels: string[]): TextScreenResult {
  return screenText(labels.join(' | '));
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

export function decisionIsRisky(d: ModelDecision): boolean {
  return d.riskFlags.length > 0 || d.riskUnknown || d.screenKind === 'sensitive' || screenLabels(d.evidenceLabels).risky;
}
