import { Signal } from '@angular/core';
import { RefusalReason } from './ordering';

export abstract class OrderingFacade {
  abstract readonly takingOrders: Signal<boolean>;
  abstract readonly unsent: Signal<boolean>;
  abstract readonly refused: Signal<RefusalReason | null>;
  abstract checkOut(customerName?: string): void;
}
