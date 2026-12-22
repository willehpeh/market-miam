import { Injectable } from '@angular/core';
import { fromEvent, take } from 'rxjs';
import { CodeSound } from './code-sound';

@Injectable()
export class AudioCodeSound implements CodeSound {
  private readonly confirmed = new Audio('assets/code-confirmed.wav');
  private readonly refused = new Audio('assets/code-refused.wav');

  constructor() {
    fromEvent(document, 'pointerdown')
      .pipe(take(1))
      .subscribe(() => [this.confirmed, this.refused].forEach((sound) => this.unlock(sound)));
  }

  confirm(): void {
    this.ring(this.confirmed);
  }

  refuse(): void {
    this.ring(this.refused);
  }

  private ring(sound: HTMLAudioElement): void {
    sound.currentTime = 0;
    sound.play().catch(() => undefined);
  }

  private unlock(sound: HTMLAudioElement): void {
    sound.muted = true;
    sound
      .play()
      .then(() => {
        sound.pause();
        sound.muted = false;
      })
      .catch(() => undefined);
  }
}
