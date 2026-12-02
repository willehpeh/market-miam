import { signal } from '@angular/core';
import { AssignmentFacade } from './assignment.facade';
import { AssignmentRefusal, NameRefusal, RefusedAssignment } from './assignments';
import { FakeAccountsFacade } from '../accounts/fake.accounts.facade';
import { Answers } from '../core/answers';

export class FakeAssignmentFacade implements AssignmentFacade {
  readonly assigning = signal<string | null>(null);
  readonly refused = signal<RefusedAssignment | null>(null);
  readonly assigned: { vendorId: string; subdomain: string }[] = [];
  private readonly answers = new Answers();
  private outcome = (vendorId: string, subdomain: string): void => this.accepted(vendorId, subdomain);

  constructor(private readonly accounts = new FakeAccountsFacade()) {}

  accepting(): void {
    this.outcome = (vendorId, subdomain) => this.accepted(vendorId, subdomain);
  }

  refusing(refusal: NameRefusal): void {
    this.outcome = (vendorId) => this.refusedFor(vendorId, refusal);
  }

  goUnreachable(): void {
    this.outcome = (vendorId) => this.refusedFor(vendorId, 'not-assigned');
  }

  answerLater(): void {
    this.answers.holdBack();
  }

  answer(): void {
    this.answers.release();
  }

  assign(vendorId: string, subdomain: string): void {
    this.assigned.push({ vendorId, subdomain });
    this.assigning.set(vendorId);
    this.refused.set(null);
    this.answers.give(() => this.outcome(vendorId, subdomain));
  }

  private accepted(vendorId: string, subdomain: string): void {
    this.assigning.set(null);
    this.accounts.assigned(vendorId, subdomain);
  }

  private refusedFor(vendorId: string, refusal: AssignmentRefusal): void {
    this.assigning.set(null);
    this.refused.set({ vendorId, refusal });
  }
}
