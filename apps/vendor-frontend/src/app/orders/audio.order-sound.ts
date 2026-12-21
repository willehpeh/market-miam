import { Injectable, signal, Signal } from '@angular/core';
import { fromEvent, take } from 'rxjs';
import { OrderSound } from './order-sound';

const MUTED = 'order-sound-muted';

@Injectable()
export class AudioOrderSound implements OrderSound {
  private readonly chime = new Audio('assets/order-chime.wav');
  private readonly armed = signal(false);
  private readonly muted = signal(localStorage.getItem(MUTED) !== null);
  private owed = false;

  constructor() {
    fromEvent(document, 'pointerdown')
      .pipe(take(1))
      .subscribe(() => this.arm());
  }

  play(): void {
    if (this.armed()) {
      this.ring();
    } else {
      this.owed = true;
    }
  }

  isArmed(): Signal<boolean> {
    return this.armed;
  }

  isMuted(): Signal<boolean> {
    return this.muted;
  }

  mute(): void {
    localStorage.setItem(MUTED, 'yes');
    this.muted.set(true);
  }

  unmute(): void {
    localStorage.removeItem(MUTED);
    this.muted.set(false);
  }

  private arm(): void {
    this.armed.set(true);
    if (this.owed && !this.muted()) {
      this.ring();
    } else {
      this.unlock();
    }
  }

  private ring(): void {
    this.chime.currentTime = 0;
    this.chime.play().catch(() => undefined);
  }

  private unlock(): void {
    this.chime.muted = true;
    this.chime
      .play()
      .then(() => {
        this.chime.pause();
        this.chime.muted = false;
      })
      .catch(() => undefined);
  }
}
