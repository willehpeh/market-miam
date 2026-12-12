import { Signal } from '@angular/core';
import { RegistrationStatus } from './payment-account';

export abstract class PaymentAccountFacade {
  abstract readonly canTakePayments: Signal<boolean>;
  abstract readonly registration: Signal<RegistrationStatus>;
  abstract readonly connectionFailed: Signal<boolean>;
  abstract readonly connecting: Signal<boolean>;

  abstract load(): void;

  abstract continueOnStripe(): void;
}
