import { Injectable, signal, Signal } from '@angular/core';
import { OrderSound } from './order-sound';

@Injectable()
export class AudioOrderSound implements OrderSound {
  private readonly muted = signal(false);

  play(): void {
    void new Audio('assets/order-chime.wav').play();
  }

  isMuted(): Signal<boolean> {
    return this.muted;
  }
}
