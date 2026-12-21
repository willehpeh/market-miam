import { Signal } from '@angular/core';

export abstract class OrderSound {
  abstract play(): void;
  abstract isArmed(): Signal<boolean>;
  abstract isMuted(): Signal<boolean>;
  abstract mute(): void;
  abstract unmute(): void;
}
