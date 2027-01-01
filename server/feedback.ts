// Players' bug reports and suggestions, on their way to the table straits_run.feedback (db/, and docs/feedback.md for reading it).
// Nothing about the sender comes with them: no name, no key, no address.
import { cleanFeedback, type Feedback } from '../shared/feedback.ts';

/** Checks what came in and has it kept. Answers with what to tell the player if that failed, or null. keep: null without a database. */
export async function takeFeedback(raw: unknown, keep: ((f: Feedback) => Promise<void>) | null): Promise<{ status: number; why: string } | null> {
  const f = cleanFeedback(raw); if (!f) return { status: 400, why: 'That could not be read. Write at least a short sentence.' };
  if (!keep) return { status: 503, why: 'Feedback is not open yet. Nothing was sent.' };
  try { await keep(f); return null; } catch (e) { /* never what the player wrote, which a database's message can repeat */ console.error('feedback', e instanceof Error ? e.name : 'failed', (e as { code?: unknown } | null)?.code ?? ''); return { status: 503, why: 'It could not be sent just now. Try again in a moment.' }; }
}
