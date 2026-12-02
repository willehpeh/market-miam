import { signal } from '@angular/core';
import { ErasureFacade } from './erasure.facade';
import { FakeAccountsFacade } from '../accounts/fake.accounts.facade';
import { Answers } from '../core/answers';

export class FakeErasureFacade implements ErasureFacade {
  private readonly inFlight = signal<string | null>(null);
  private readonly failedFor = signal<string | null>(null);
  private readonly answers = new Answers();
  private outcome = (vendorId: string): void => this.accepted(vendorId);

  readonly erasing = this.inFlight.asReadonly();
  readonly failed = this.failedFor.asReadonly();

  constructor(private readonly accounts = new FakeAccountsFacade()) {}

  accepting(): void {
    this.outcome = (vendorId) => this.accepted(vendorId);
  }

  goUnreachable(): void {
    this.outcome = (vendorId) => {
      this.inFlight.set(null);
      this.failedFor.set(vendorId);
    };
  }

  answerLater(): void {
    this.answers.holdBack();
  }

  answer(): void {
    this.answers.release();
  }

  erase(vendorId: string): void {
    this.inFlight.set(vendorId);
    this.failedFor.set(null);
    this.answers.give(() => this.outcome(vendorId));
  }

  private accepted(vendorId: string): void {
    this.inFlight.set(null);
    this.accounts.erased(vendorId);
  }
}
