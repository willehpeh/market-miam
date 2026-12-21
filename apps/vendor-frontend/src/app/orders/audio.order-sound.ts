import { Injectable, signal, Signal } from '@angular/core';
import { fromEvent, take } from 'rxjs';
import { OrderSound } from './order-sound';

@Injectable()
export class AudioOrderSound implements OrderSound {
  private readonly armed = signal(false);
  private readonly muted = signal(false);

  constructor() {
    fromEvent(document, 'pointerdown')
      .pipe(take(1))
      .subscribe(() => this.armed.set(true));
  }

  play(): void {
    void new Audio('assets/order-chime.wav').play();
  }

  isArmed(): Signal<boolean> {
    return this.armed;
  }

  isMuted(): Signal<boolean> {
    return this.muted;
  }
}
