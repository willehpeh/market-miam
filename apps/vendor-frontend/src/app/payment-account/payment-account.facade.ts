import { Signal } from '@angular/core';
import { RegistrationStatus } from './payment-account';
import { AccountPrefill } from './account-prefill';
import { RegistrationId } from './registration-id';

export abstract class PaymentAccountFacade {
  abstract readonly canTakePayments: Signal<boolean>;
  abstract readonly registration: Signal<RegistrationStatus>;
  abstract readonly awaitingDetails: Signal<boolean>;
  abstract readonly connectionFailed: Signal<boolean>;
  abstract readonly connecting: Signal<boolean>;
  abstract readonly takingLonger: Signal<boolean>;
  abstract readonly openingStripe: Signal<boolean>;
  abstract readonly openingFailed: Signal<boolean>;

  abstract load(): void;

  abstract resumeConnection(): void;

  abstract continueOnStripe(): void;

  abstract connect(prefill: AccountPrefill, registrationId: RegistrationId): void;

  abstract openStripe(): void;
}
