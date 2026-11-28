import { PaymentAccountAlreadyExistsError } from './payment-account-already-exists.error';
import { RegistrationAlreadyOpenError } from './registration-already-open.error';

export interface RegistrationState {
  allowNewRegistration(): void;
  isOpen(registrationId: string): boolean;
}

export class NoOpenRegistration implements RegistrationState {
  allowNewRegistration(): void {}

  isOpen(): boolean {
    return false;
  }
}

export class OpenRegistration implements RegistrationState {
  constructor(private readonly registrationId: string) {}

  allowNewRegistration(): void {
    throw new RegistrationAlreadyOpenError();
  }

  isOpen(registrationId: string): boolean {
    return registrationId === this.registrationId;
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
