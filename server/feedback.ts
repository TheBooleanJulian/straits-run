// Where players' bug reports and suggestions go. Nothing about the sender comes with them: no name, no key, no address.
import { cleanFeedback, type Feedback } from '../shared/feedback.ts';

/** Passes one on. Throws if it could not. */
export type Channel = (f: Feedback) => Promise<void>;
/** Not chosen yet, so nothing is kept or sent anywhere and the built game does not show the form (FEEDBACK_OPEN in shared/feedback.ts).
 * With the channel, Credits must say what is kept of a message and for how long. */
export const channel: Channel | null = null;
/** Checks what came in and passes it on. Answers with what to tell the player if that failed, or null. */
export async function takeFeedback(raw: unknown, to: Channel | null = channel): Promise<{ status: number; why: string } | null> {
  const f = cleanFeedback(raw); if (!f) return { status: 400, why: 'That could not be read. Write at least a short sentence.' };
  if (!to) return { status: 503, why: 'Feedback is not open yet. Nothing was sent.' };
  try { await to(f); return null; } catch (e) { console.error('feedback', e instanceof Error ? e.name : 'failed'); /* never what the player wrote */ return { status: 503, why: 'It could not be sent just now. Try again in a moment.' }; }
}
