import { Injectable, signal } from '@angular/core';
import { Euros } from '../../core/euros';
import { BasketFacade } from './basket.facade';

@Injectable()
export class StoreBasketFacade implements BasketFacade {
  readonly dishCount = signal(0).asReadonly();
  readonly total = signal(Euros.ofCents(0)).asReadonly();

  add(): void {}
}
