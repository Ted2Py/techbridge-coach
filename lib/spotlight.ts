import type { Target } from './contracts';
import type { Mask } from './redaction';
import { assessModelText } from './risk';

/**
 * VISUAL SPOTLIGHT. The model may point at ONE element on the screenshot it was shown, as [ymin, xmin, ymax, xmax] on a 0..1000 scale
 * (Gemini's native box convention). It is an AI ESTIMATE. Anything out of bounds, mis-ordered, tiny, huge, or captioned with risky text is dropped:
 * no highlight is better than a wrong or invented one.
 */
const MIN_SIDE = 15;            // 1.5% of the image: smaller is a guess at a pixel
const MAX_AREA = 0.5 * 1e6;     // more than half the screen is not "an element"

export function cleanTarget(raw: unknown): Target | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const { box, label } = raw as { box?: unknown; label?: unknown };
  if (!Array.isArray(box) || box.length !== 4 || !box.every((n) => typeof n === 'number' && Number.isFinite(n))) return undefined;
  const [ymin, xmin, ymax, xmax] = box as number[];
  if ([ymin, xmin, ymax, xmax].some((n) => n! < 0 || n! > 1000)) return undefined;
  if (!(ymin! < ymax! && xmin! < xmax!)) return undefined;
  if (ymax! - ymin! < MIN_SIDE || xmax! - xmin! < MIN_SIDE) return undefined;
  if ((ymax! - ymin!) * (xmax! - xmin!) > MAX_AREA) return undefined;
  const text = typeof label === 'string' ? label.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
  if (text && assessModelText([text]).level !== 'ok') return undefined;
  return { box: [Math.round(ymin!), Math.round(xmin!), Math.round(ymax!), Math.round(xmax!)], label: text || 'Click here' };
}

/** CSS percentages of the image box. Because the box is normalized to the image, this holds at any image size or aspect ratio. */
export function targetStyle(box: Target['box']) {
  const [ymin, xmin, ymax, xmax] = box;
  return { left: `${xmin / 10}%`, top: `${ymin / 10}%`, width: `${(xmax - xmin) / 10}%`, height: `${(ymax - ymin) / 10}%` };
}

/** True if the target touches any covered (redacted) area. Masks are fractions 0..1 of the image. */
export function overlapsMask(box: Target['box'], masks: Mask[]): boolean {
  const [ymin, xmin, ymax, xmax] = box.map((n) => n / 1000) as [number, number, number, number];
  return masks.some((m) => m.x < xmax && m.x + m.w > xmin && m.y < ymax && m.y + m.h > ymin);
}
