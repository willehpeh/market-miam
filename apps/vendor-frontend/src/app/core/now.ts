import { Signal } from '@angular/core';

export abstract class Now {
  abstract time(): Signal<string>;
}
