import { RegistrationId } from '../payment-accounts/registration-id';
import { PaymentAccountAlreadyExistsError } from './payment-account-already-exists.error';
import { RegistrationAlreadyOpenError } from './registration-already-open.error';

export interface RegistrationState {
  allowNewRegistration(): void;
  isOpen(registrationId: RegistrationId): boolean;
}

export class NoOpenRegistration implements RegistrationState {
  allowNewRegistration(): void {}

  isOpen(): boolean {
    return false;
  }
}

export class OpenRegistration implements RegistrationState {
  constructor(private readonly registrationId: RegistrationId) {}

  allowNewRegistration(): void {
    throw new RegistrationAlreadyOpenError();
  }

  isOpen(registrationId: RegistrationId): boolean {
    return registrationId.value() === this.registrationId.value();
  }
}

export class ConfirmedRegistration implements RegistrationState {
  allowNewRegistration(): void {
    throw new PaymentAccountAlreadyExistsError();
  }

  isOpen(): boolean {
    return false;
  }
}
