import { signal, Signal } from '@angular/core';
import { OrderSound } from './order-sound';

export class FakeOrderSound implements OrderSound {
  private played = 0;
  private readonly muted = signal(false);

  play(): void {
    this.played += 1;
  }

  isMuted(): Signal<boolean> {
    return this.muted;
  }

  mute(): void {
    this.muted.set(true);
  }

  timesPlayed(): number {
    return this.played;
  }
}
