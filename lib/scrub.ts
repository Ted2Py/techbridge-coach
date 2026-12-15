/**
 * Removes instance-specific and private-looking details from text BEFORE it is kept in a session summary or sent for lesson generation,
 * and again on generated lessons. Deterministic and conservative; it cannot find personal NAMES (the lesson prompt forbids them).
 */
export function scrubPrivate(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, 'an email address')
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, 'a link')
    .replace(/\b[a-z0-9-]+\.(?:com|net|org|io|co|us|edu|gov|app|me)(?:\/\S*)?\b/gi, (m) => (/^(zoom|gmail|google|microsoft|outlook|yahoo)\./i.test(m) ? m : 'a website'))
    .replace(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/g, 'a date')
    .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?\b/gi, 'a date')
    .replace(/\b(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?\b/gi, 'a day')
    .replace(/\b\d{1,2}:\d{2}\s?(?:am|pm)?\b/gi, 'a time')
    .replace(/\+?\d[\d\s().-]{5,}\d/g, 'a number')
    .replace(/\s+/g, ' ')
    .trim();
}
