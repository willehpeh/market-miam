import { signal, Signal } from '@angular/core';
import { OrderSound } from './order-sound';

export class FakeOrderSound implements OrderSound {
  private played = 0;
  private readonly muted = signal(false);
  private readonly armed = signal(true);

  play(): void {
    this.played += 1;
  }

  isMuted(): Signal<boolean> {
    return this.muted;
  }

  mute(): void {
    this.muted.set(true);
  }

  unmute(): void {
    this.muted.set(false);
  }

  isArmed(): Signal<boolean> {
    return this.armed;
  }

  arm(): void {
    this.armed.set(true);
  }

  awaitTheFirstTouch(): void {
    this.armed.set(false);
  }

  timesPlayed(): number {
    return this.played;
  }
}
