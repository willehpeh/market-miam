import { Signal } from '@angular/core';
import { Euros } from '../../core/euros';

export abstract class BasketFacade {
  abstract readonly dishCount: Signal<number>;
  abstract readonly total: Signal<Euros>;
  abstract add(itemId: string, quantity: number): void;
}
