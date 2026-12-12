import { Observable } from 'rxjs';

export type RegistrationStatus = 'not-started' | 'started' | 'failed' | 'confirmed';

export interface PaymentAccountView {
  canTakePayments: boolean;
  registration: RegistrationStatus;
  awaitingDetails: boolean;
}

export interface ServedPaymentAccount extends PaymentAccountView {
  publishableKey: string;
}

export interface OnboardingLink {
  url: string;
}

export abstract class PaymentAccount {
  abstract view(): Observable<ServedPaymentAccount>;
  abstract onboardingLink(): Observable<OnboardingLink>;
  abstract register(registrationId: string, accountToken: string): Observable<void>;
}
