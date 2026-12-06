import { Signal } from '@angular/core';

export abstract class PaymentAccountFacade {
  abstract readonly canTakePayments: Signal<boolean>;

  abstract load(): void;
}
