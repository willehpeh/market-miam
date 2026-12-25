import { Signal } from '@angular/core';
import { PauseViewModel } from '../storefront-view-model';
import { RefusalReason, UnsentCause } from './ordering';

export abstract class OrderingFacade {
  abstract readonly takingOrders: Signal<boolean>;
  abstract readonly unsent: Signal<boolean>;
  abstract readonly unsentBecause: Signal<UnsentCause | null>;
  abstract readonly refused: Signal<RefusalReason | null>;
  abstract readonly paused: Signal<PauseViewModel | null>;
  abstract checkOut(customerName?: string): void;
}
