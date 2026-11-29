import { Signal } from '@angular/core';

export abstract class OrderingFacade {
  abstract readonly canTakePayments: Signal<boolean>;
}
