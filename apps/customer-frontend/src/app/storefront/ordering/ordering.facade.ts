import { Signal } from '@angular/core';

export abstract class OrderingFacade {
  abstract readonly takingOrders: Signal<boolean>;
}
