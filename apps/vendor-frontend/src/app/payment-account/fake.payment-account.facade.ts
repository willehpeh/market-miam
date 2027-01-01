import { Injectable, signal } from '@angular/core';
import { PaymentAccountFacade } from './payment-account.facade';
import { PaymentAccountView, RegistrationStatus } from './payment-account';
import { AccountPrefill } from './account-prefill';
import { RegistrationId } from './registration-id';

@Injectable()
export class FakePaymentAccountFacade implements PaymentAccountFacade {
  private readonly taking = signal(false);
  private readonly registering = signal<RegistrationStatus>('not-started');
  private readonly awaiting = signal(false);
  private readonly failing = signal(false);
  private readonly connectingNow = signal(false);
  private readonly slow = signal(false);
  private readonly openingNow = signal(false);
  private readonly openingFails = signal(false);
  private reachable = true;
  private answer: PaymentAccountView = { canTakePayments: false, registration: 'not-started', awaitingDetails: false };
  readonly canTakePayments = this.taking.asReadonly();
  readonly registration = this.registering.asReadonly();
  readonly awaitingDetails = this.awaiting.asReadonly();
  readonly connectionFailed = this.failing.asReadonly();
  readonly connecting = this.connectingNow.asReadonly();
  readonly takingLonger = this.slow.asReadonly();
  readonly openingStripe = this.openingNow.asReadonly();
  readonly openingFailed = this.openingFails.asReadonly();
  continuedOnStripe = false;
  readonly connections: { prefill: AccountPrefill; registrationId: RegistrationId }[] = [];

  answering(account: PaymentAccountView): void {
    this.answer = account;
  }

  takeLonger(): void {
    this.slow.set(true);
  }

  goUnreachable(): void {
    this.reachable = false;
  }

  comeBack(): void {
    this.reachable = true;
  }

  continueOnStripe(): void {
    this.continuedOnStripe = true;
    this.failing.set(!this.reachable);
  }

  connect(prefill: AccountPrefill, registrationId: RegistrationId): void {
    this.connections.push({ prefill, registrationId });
    this.connectingNow.set(this.reachable);
    this.failing.set(!this.reachable);
  }

  openStripe(): void {
    this.openingNow.set(true);
    this.openingFails.set(!this.reachable);
  }

  resumeConnection(): void {
    this.load();
    this.connectingNow.set(this.answer.registration === 'started');
  }

  load(): void {
    this.taking.set(this.answer.canTakePayments);
    this.registering.set(this.answer.registration);
    this.awaiting.set(this.answer.awaitingDetails);
  }
}
