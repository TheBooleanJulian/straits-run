import { FEEDBACK_KINDS, FEEDBACK_LEAST, FEEDBACK_MOST, type Feedback, type FeedbackKind } from '../../shared/feedback.ts';
import { sendFeedback } from '../online/player.ts';
import { why } from './online.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const ASK: Record<FeedbackKind, string> = { bug: 'What went wrong, and what were you doing?', idea: 'What would you like to see?' };

/** The form for a bug report or a suggestion. What is written stays in it until it has been sent. */
export class FeedbackForm {
  private dialog = $<HTMLDialogElement>('feedback'); private text = $<HTMLTextAreaElement>('feedback-text'); private go = $<HTMLButtonElement>('feedback-send'); private add = $<HTMLInputElement>('feedback-add'); private picks = [...document.querySelectorAll<HTMLInputElement>('#feedback-kind input')]; private about: () => string; private extra = '';
  /** about: the release, the vehicle, the place and the device, in words. */
  constructor(about: () => string) {
    this.about = about; this.text.maxLength = FEEDBACK_MOST; for (const p of this.picks) p.onchange = () => this.draw(); this.text.oninput = () => this.draw();
    $('feedback-close').onclick = () => this.dialog.close(); $('feedback-form').onsubmit = e => { e.preventDefault(); void this.send(); };
  }
  private get kind(): FeedbackKind { return this.picks.find(p => p.checked)!.value as FeedbackKind; }
  private draw() { const bug = this.kind === 'bug'; $('feedback-ask').textContent = ASK[this.kind]; $('feedback-device').hidden = !bug; $('feedback-count').textContent = `${this.text.value.length} of ${FEEDBACK_MOST}`; }
  private say(text: string, bad = false) { const n = $('feedback-note'); n.textContent = text; n.classList.toggle('bad', bad); }
  /** Opens the form. Resolves when it closes. */
  open(): Promise<void> {
    if (this.dialog.open) return Promise.resolve(); this.extra = this.about(); $('feedback-about').textContent = this.extra; this.dialog.classList.remove('sent'); $('feedback-title').textContent = 'Send feedback'; $('feedback-close').textContent = 'Cancel'; this.say(''); this.draw();
    return new Promise(done => { this.dialog.addEventListener('close', () => done(), { once: true }); this.dialog.showModal(); this.text.focus(); });
  }
  private async send() {
    const kind = this.kind, text = this.text.value.trim(); if (text.length < FEEDBACK_LEAST) { this.say('Write at least a short sentence.', true); return this.text.focus(); }
    const f: Feedback = { kind, text, ...(kind === 'bug' && this.add.checked && { about: this.extra }) }; this.go.disabled = true; this.say('Sending.');
    try { await sendFeedback(f); this.text.value = ''; this.dialog.classList.add('sent'); $('feedback-title').textContent = 'Thank you'; this.say(`Your ${FEEDBACK_KINDS[kind].toLowerCase()} has been sent.`); $('feedback-close').textContent = 'Close'; if (this.dialog.open) $('feedback-close').focus(); }
    catch (e) { this.say(`${why(e)} What you wrote is still here.`, true); } finally { this.go.disabled = false; }
  }
}
