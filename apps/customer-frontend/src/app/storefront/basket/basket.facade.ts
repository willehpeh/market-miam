import { Signal } from '@angular/core';
import { Euros } from '../../core/euros';
import { BasketLine } from './basket-line';
import { PricedLine } from './priced-line';

export abstract class BasketFacade {
  abstract readonly dishCount: Signal<number>;
  abstract readonly total: Signal<Euros>;
  abstract readonly lines: Signal<PricedLine[]>;
  abstract readonly withdrawn: Signal<boolean>;
  abstract readonly emptied: Signal<boolean>;
  abstract readonly customerName: Signal<string>;
  abstract add(line: BasketLine): void;
  abstract change(line: BasketLine): void;
  abstract nameCustomer(name: string): void;
  abstract ordered(): void;
}
