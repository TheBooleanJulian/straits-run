// Feedback from players: what the game sends, and the check both sides make.

/** Whether the built game offers the form. Turn it on together with a channel in server/feedback.ts: tests/feedback.test.ts keeps the two in step. */
export const FEEDBACK_OPEN: boolean = false;
export const FEEDBACK_KINDS = { bug: 'Bug report', idea: 'Suggestion' } as const;
export type FeedbackKind = keyof typeof FEEDBACK_KINDS;
/** about: the release, the vehicle, the place and the device. Only with a bug report, and only if the player leaves it ticked. */
export interface Feedback { kind: FeedbackKind; text: string; about?: string }
export const FEEDBACK_LEAST = 10, FEEDBACK_MOST = 1000, ABOUT_MOST = 1000;
/** Lines of plain text: no control characters, no spaces at the ends of lines, no more than one empty line in a row. */
const lines = (s: string) => s.replace(/\r\n?/g, '\n').replace(/[^\P{C}\n\u200d]/gu, ' ').replace(/[^\S\n]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
/** A report or suggestion fit to pass on, or null. */
export function cleanFeedback(raw: unknown): Feedback | null {
  if (!raw || typeof raw !== 'object') return null; const { kind, text, about } = raw as Record<string, unknown>;
  if (typeof kind !== 'string' || !Object.hasOwn(FEEDBACK_KINDS, kind) || typeof text !== 'string' || text.length > FEEDBACK_MOST) return null;
  const said = lines(text); if (said.length < FEEDBACK_LEAST) return null; const extra = kind === 'bug' && typeof about === 'string' ? lines(about.slice(0, ABOUT_MOST)) : '';
  return { kind: kind as FeedbackKind, text: said, ...(extra && { about: extra }) };
}
