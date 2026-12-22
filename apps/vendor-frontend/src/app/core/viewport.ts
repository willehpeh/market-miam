import { Signal } from '@angular/core';

export abstract class Viewport {
  abstract isWide(): Signal<boolean>;
}
