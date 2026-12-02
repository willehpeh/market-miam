import { signal } from '@angular/core';
import { ErasureFacade } from './erasure.facade';
import { FakeAccountsFacade } from '../accounts/fake.accounts.facade';

export class FakeErasureFacade implements ErasureFacade {
  readonly erasing = signal<string | null>(null);
  readonly failed = signal<string | null>(null);
  readonly erased: string[] = [];

  constructor(private readonly accounts = new FakeAccountsFacade()) {}

  accepting(): void {}

  goUnreachable(): void {}

  answerLater(): void {}

  answer(): void {}

  erase(vendorId: string): void {
    this.erased.push(vendorId);
  }
}
