import { signal } from '@angular/core';
import { ErasureFacade } from './erasure.facade';
import { FakeAccountsFacade } from '../accounts/fake.accounts.facade';
import { Answers } from '../core/answers';

export class FakeErasureFacade implements ErasureFacade {
  readonly erasing = signal<string | null>(null);
  readonly failed = signal<string | null>(null);
  readonly erased: string[] = [];
  private readonly answers = new Answers();
  private outcome = (vendorId: string): void => this.accepted(vendorId);

  constructor(private readonly accounts = new FakeAccountsFacade()) {}

  accepting(): void {
    this.outcome = (vendorId) => this.accepted(vendorId);
  }

  goUnreachable(): void {
    this.outcome = (vendorId) => {
      this.erasing.set(null);
      this.failed.set(vendorId);
    };
  }

  answerLater(): void {
    this.answers.holdBack();
  }

  answer(): void {
    this.answers.release();
  }

  erase(vendorId: string): void {
    this.erased.push(vendorId);
    this.erasing.set(vendorId);
    this.failed.set(null);
    this.answers.give(() => this.outcome(vendorId));
  }

  private accepted(vendorId: string): void {
    this.erasing.set(null);
    this.accounts.erased(vendorId);
  }
}
