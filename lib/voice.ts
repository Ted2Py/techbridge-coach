export type VoiceCommand = { type: 'done' | 'stuck' | 'repeat' } | { type: 'ask'; text: string };

/** Maps what the learner said to a simple command. Anything else is a question (shown to the learner before it is sent). */
export function parseCommand(raw: string): VoiceCommand {
  const t = raw.toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^(i am |i'm |im )?(done|finished)( now)?$|^i did it$|^i have done it$/.test(t)) return { type: 'done' };
  if (/^(i am |i'm |im )?(stuck|lost)$|^i can'?t do (it|that)$|^help me$/.test(t)) return { type: 'stuck' };
  if (/^(please )?(repeat|say (that |it )?again|read (that |it )?again|repeat that)( please)?$/.test(t)) return { type: 'repeat' };
  return { type: 'ask', text: raw.trim().slice(0, 500) };
}
