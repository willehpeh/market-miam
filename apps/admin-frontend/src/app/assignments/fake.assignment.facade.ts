import { signal } from '@angular/core';
import { AssignmentFacade } from './assignment.facade';
import { NameRefusal, RefusedAssignment } from './assignments';
import { FakeAccountsFacade } from '../accounts/fake.accounts.facade';

export class FakeAssignmentFacade implements AssignmentFacade {
  readonly assigning = signal<string | null>(null);
  readonly refused = signal<RefusedAssignment | null>(null);
  readonly assigned: { vendorId: string; subdomain: string }[] = [];

  constructor(private readonly accounts = new FakeAccountsFacade()) {}

  accepting(): void {}

  refusing(refusal: NameRefusal): void {}

  goUnreachable(): void {}

  answerLater(): void {}

  answer(): void {}

  assign(vendorId: string, subdomain: string): void {
    this.assigned.push({ vendorId, subdomain });
  }
}
