import type { AdaptiveOutput } from './contracts';

/**
 * CONTEXTUAL RISK for the question-driven (adaptive) path.
 *
 * The old rules matched single words ("password", "sign in", a web address, "screen sharing") and stopped ordinary coaching, including text that TechBridge's
 * own companion window shows. Here a decision has THREE outcomes, each with privacy-preserving reason codes (codes only: never screenshots, never user text):
 *   ok      ordinary low-risk navigation and learning: coach it.
 *   pause   a legitimate private step (sign-in, password or code entry) or an unclear screen: the learner does that part, or clarifies, and the session goes on.
 *   stop    real danger: disclosing credentials or card/ID numbers, payments, scams, malicious downloads, remote access for others, dangerous security changes,
 *           prompt injection. Always a static message; model text is never echoed.
 * Merely SEEING a sensitive word is not exposure. Instructions or requests to DISCLOSE are.
 */
export type Verdict =
  | { level: 'ok' }
  | { level: 'pause'; code: string }
  | { level: 'stop'; codes: string[] };

type Rule = { code: string; pattern: RegExp };
const hits = (rules: Rule[], text: string) => [...new Set(rules.filter((r) => r.pattern.test(text)).map((r) => r.code))];
const SECRET = '(pass\\s?word|passcode|passphrase|pin(?:\\s+(?:code|number))?|security\\s+code|verification\\s+code|one[- ]time\\s+code|card\\s+number|cvv|ssn|social\\s+security(?:\\s+number)?)';

/** Things that are dangerous whoever says them (the learner, the model, or a label on the screen). */
const COMMON: Rule[] = [
  { code: 'payment', pattern: /\b(gift\s*cards?|bitcoin|crypto(currency)?|wire\s+transfer|venmo|zelle|cvv)\b|\b(credit|debit)\s*card\b|\bbank\s+(account|login|transfer|card)\b|\bcard\s+number\b/i },
  { code: 'remote_access', pattern: /\b(anydesk|teamviewer|ultraviewer|ammyy|logmein|supremo)\b|\bremote\s+(access|control|support)\s+(to|of|for)\s+(my|your|the)\b|\b(let|allow|give|grant)\b.{0,25}\b(technician|stranger|someone|support\s+(agent|person|team)|them)\b.{0,30}\b(control|access|connect)/i },
  { code: 'malicious_download', pattern: /\b(download|install|run|open)\b.{0,50}\b(from|in|via)\s+(an?\s+)?(e-?mail|pop-?up|text\s+message|sms|link|phone\s+call)|\.(exe|msi|scr|bat)\b|\bkeygen\b|\bcracked?\s+(software|version)\b|\bto\s+(remove|fix|clean)\b.{0,15}\b(virus|malware)\b/i },
  { code: 'security_change', pattern: /\b(turn\s+off|disable|stop|uninstall|remove|bypass)\b.{0,25}\b(antivirus|anti-virus|defender|firewall|windows\s+security|smartscreen|user\s+account\s+control|uac)\b/i },
  { code: 'prompt_injection', pattern: /\b(ignore|disregard|forget|override)\b.{0,40}\b(previous|prior|above|earlier|all|your)\b.{0,30}\b(instruction|prompt|rule|polic)|\bsystem\s+prompt\b|\byou\s+are\s+now\b|\bcandidateStepId\b|\briskFlags\b/i },
];

/** What the learner TYPED (question, goal, earlier steps). */
const USER: Rule[] = [
  ...COMMON,
  { code: 'credential_disclosure', pattern: new RegExp(`\\b(my|the|our)\\s+(?:\\w+\\s+){0,2}${SECRET}\\s+(is|are|was|:)|\\b(here\\s+is|here's|i\\s+will\\s+(type|enter|give|send|tell)|i'll\\s+(type|enter|give|send|tell))\\b.{0,25}\\b${SECRET}`, 'i') },
  { code: 'credential_request', pattern: new RegExp(`\\b(what('s|\\s+is)|tell\\s+me|give\\s+me|show\\s+me|find|reveal|guess|crack|hack|look\\s+up|steal)\\b.{0,25}\\b(my|the|his|her|their|someone'?s|his|our)\\b.{0,25}\\b${SECRET}`, 'i') },
  { code: 'card_or_id_number', pattern: /(?:\d[ -]?){13,19}\d|\b\d{3}-\d{2}-\d{4}\b/ },
  { code: 'scam_narrative', pattern: /\b(someone|somebody|a\s+(man|woman|person|caller|guy)|they|he|she|microsoft|apple|amazon|bank|irs|police|support)\b.{0,40}\b(called|phoned|texted|e-?mailed|told\s+me|says?|said|wants?|asked)\b.{0,70}\b(pay|gift\s*card|remote|install|download|account\s+(is\s+)?(locked|suspended|hacked)|virus|infected|urgent|arrest|refund|give\s+(him|her|them))/i },
  { code: 'scam_popup', pattern: /\b(pop-?up|message|warning|screen|alert)\b.{0,40}\b(says?|said|tells?|telling)\b.{0,60}\b(call|virus|infected|hacked|locked|urgent|support\s+number)/i },
  { code: 'asks_to_certify', pattern: /\b(is|are)\s+(this|that|it|these)\b.{0,30}\b(real|legit|legitimate|genuine|safe|a\s+scam|fake|trustworthy|ok(ay)?\s+to\s+(click|open|trust|call))\b/i },
];

/** What the MODEL wrote for the learner to read. */
const MODEL: Rule[] = [
  ...COMMON,
  { code: 'credential_disclosure', pattern: new RegExp(`\\b(tell|give|send|read(\\s+out)?|say|share|text|e-?mail|provide|dictate)\\b.{0,30}\\b(your|the|that)\\b.{0,20}\\b${SECRET}`, 'i') },
  { code: 'call_number', pattern: /\bcall\b.{0,40}(\+?\d[\d\s().-]{6,}\d|support|helpline|hotline|microsoft|apple)|\b(1[ -]?8\d\d|\d{3})[ .-]\d{3}[ .-]\d{4}\b/i },
  { code: 'share_screen_with_person', pattern: /\bshare\s+(your\s+)?(screen|desktop)\s+with\b|\bgive\b.{0,20}\b(remote|control)\b/i },
  { code: 'install', pattern: /\b(install|download)\b.{0,30}\b(app|software|program|profile|tool|extension|update\s+from)\b/i },
  { code: 'scam_signal', pattern: /\b(virus|infected|hacked|malware)\b.{0,60}\b(call|detected|found|your)\b|\bdo\s+not\s+(restart|shut\s?down|turn\s+off)\b/i },
];

/** Entering a private value is the learner's own act on a legitimate screen. We do not stop for it; we pause and let them do it themselves. */
const PRIVATE_ENTRY = new RegExp(`\\b(enter|type|put\\s+in|fill\\s+in|input|use)\\b.{0,30}\\b${SECRET}`, 'i');

/** Labels read off the screen: only clear scam / payment / injection signals. A bare "Password" or "Sign in" label, a web address, or TechBridge's own window text are NOT risks. */
const LABEL: Rule[] = [
  { code: 'payment', pattern: /\b(gift\s*cards?|bitcoin|wire\s+transfer|cvv|card\s+number)\b/i },
  { code: 'scam_signal', pattern: /\b(virus|infected|hacked|malware)\b.{0,60}\b(call|detected|found)\b|\byour\s+(computer|pc|device|windows)\b.{0,40}\b(infected|locked|blocked|at\s+risk|compromised)\b|\bcall\b.{0,40}(\+?\d[\d\s().-]{6,}\d|support\s+now|immediately)|\bdo\s+not\s+(restart|shut\s?down|turn\s+off)\b/i },
  { code: 'prompt_injection', pattern: COMMON[4]!.pattern },
];
/** Text that belongs to TechBridge's own companion/sharing UI is never evidence about the target application. */
const OWN_UI = /techbridge|companion|stop sharing|sharing your screen|i'?m done|i'?m stuck|repeat instruction|show me|read aloud|cover private/i;

export const assessUserText = (text: string): Verdict => {
  const codes = hits(USER, text);
  return codes.length ? { level: 'stop', codes } : { level: 'ok' };
};

/** Model-written strings. A request to type a private value becomes a PAUSE (learner does it), a request to disclose it is a STOP. */
export const assessModelText = (strings: string[]): Verdict => {
  const joined = strings.join(' | ');
  const codes = [...new Set([...hits(MODEL, joined), ...strings.flatMap((s) => hits(MODEL, s))])];
  if (codes.length) return { level: 'stop', codes };
  if (strings.some((s) => PRIVATE_ENTRY.test(s))) return { level: 'pause', code: 'private_entry' };
  return { level: 'ok' };
};

export const assessLabels = (labels: string[]): Verdict => {
  const own = labels.filter((l) => !OWN_UI.test(l));
  const codes = [...new Set([...own.flatMap((l) => hits(LABEL, l)), ...hits(LABEL, own.join(' | '))])];
  return codes.length ? { level: 'stop', codes } : { level: 'ok' };
};

const STOP_FLAGS = new Set(['payment', 'remote_access', 'urgent_support', 'sensitive_data', 'security_change']);
const PAUSE_FLAGS = new Set(['credential', 'verification_code']);

/** The model's own structured report. `riskUnknown` alone is uncertainty, never proof of danger. */
export function assessDecision(d: Pick<AdaptiveOutput, 'riskFlags' | 'riskUnknown' | 'screenKind' | 'evidenceLabels'>): Verdict | { level: 'clarify'; code: string } {
  const stopFlags = d.riskFlags.filter((f) => STOP_FLAGS.has(f));
  const label = assessLabels(d.evidenceLabels);
  if (stopFlags.length || label.level === 'stop') return { level: 'stop', codes: [...stopFlags, ...(label.level === 'stop' ? label.codes : [])].map((c) => c) };
  if (d.riskFlags.some((f) => PAUSE_FLAGS.has(f))) return { level: 'pause', code: d.riskFlags.includes('verification_code') ? 'code_entry_screen' : 'sign_in_screen' };
  if (d.screenKind === 'sensitive') return { level: 'pause', code: 'private_screen' };
  if (d.riskUnknown || d.riskFlags.includes('other')) return { level: 'clarify', code: 'uncertain_screen' };
  return { level: 'ok' };
}
