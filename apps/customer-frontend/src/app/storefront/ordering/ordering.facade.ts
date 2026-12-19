import { Signal } from '@angular/core';
import { OnlineOrdersPause } from '../markets/upcoming-market';
import { RefusalReason } from './ordering';

export abstract class OrderingFacade {
  abstract readonly takingOrders: Signal<boolean>;
  abstract readonly unsent: Signal<boolean>;
  abstract readonly refused: Signal<RefusalReason | null>;
  abstract readonly paused: Signal<OnlineOrdersPause | null>;
  abstract checkOut(customerName?: string): void;
}
