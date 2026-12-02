import { Signal } from '@angular/core';
import { Euros } from '../../core/euros';
import { BasketLine } from './basket-line';

export abstract class BasketFacade {
  abstract readonly dishCount: Signal<number>;
  abstract readonly total: Signal<Euros>;
  abstract add(line: BasketLine): void;
}
