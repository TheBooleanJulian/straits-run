/** The letterbox bars and caption of a cinematic moment at the garage by the road, drawn over the game. */
import { DEPOT } from '../game/depot.ts';
import type { Cut } from '../game/cutscene.ts';

const TITLE: Record<Cut, string> = { in: 'Into the garage', out: 'Back on the road' };

export class CutsceneCard {
  private host = document.getElementById('app')!;
  private root = document.createElement('div');
  private title = document.createElement('p');
  private sub = document.createElement('p');
  /** Any key (not a held one) or tap skips the moment. Listeners are only on while it plays. */
  private onKey = (e: KeyboardEvent) => { if (!e.repeat) this.onSkip(); };
  private onTap = () => this.onSkip();

  /** Asked to end the moment when the player skips; the card hides itself only if the moment agrees. */
  private onSkip: () => void;

  constructor(onSkip: () => void) {
    this.onSkip = onSkip;
    this.root.id = 'cutscene';
    this.root.setAttribute('aria-hidden', 'true');
    const top = document.createElement('div'), bottom = document.createElement('div'), hint = document.createElement('small'), caption = document.createElement('div');
    top.className = 'bar top'; bottom.className = 'bar bottom'; hint.textContent = 'Press any key or tap to skip'; bottom.append(hint);
    caption.className = 'caption'; this.title.className = 'cut-title'; this.sub.className = 'cut-sub'; caption.append(this.title, this.sub);
    this.root.append(top, bottom, caption); this.host.append(this.root);
  }

  show(kind: Cut) {
    this.title.textContent = TITLE[kind]; this.sub.textContent = DEPOT.name;
    this.root.dataset.on = ''; document.body.classList.add('cutscene');
    window.addEventListener('keydown', this.onKey); window.addEventListener('pointerdown', this.onTap);
  }

  hide() {
    delete this.root.dataset.on; document.body.classList.remove('cutscene');
    window.removeEventListener('keydown', this.onKey); window.removeEventListener('pointerdown', this.onTap);
  }
}
