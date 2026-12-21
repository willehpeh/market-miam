import { Signal } from '@angular/core';

export abstract class OrderSound {
  abstract play(): void;
  abstract isMuted(): Signal<boolean>;
}
