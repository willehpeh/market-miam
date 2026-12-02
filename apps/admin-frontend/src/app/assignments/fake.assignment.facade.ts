import { signal } from '@angular/core';
import { AssignmentFacade } from './assignment.facade';
import { AssignmentRefusal, NameRefusal, RefusedAssignment } from './assignments';
import { FakeAccountsFacade } from '../accounts/fake.accounts.facade';
import { Answers } from '../core/answers';

export class FakeAssignmentFacade implements AssignmentFacade {
  private readonly inFlight = signal<string | null>(null);
  private readonly refusedFor = signal<RefusedAssignment | null>(null);
  private readonly answers = new Answers();
  private outcome = (vendorId: string, subdomain: string): void => this.accepted(vendorId, subdomain);

  readonly assigning = this.inFlight.asReadonly();
  readonly refused = this.refusedFor.asReadonly();

  constructor(private readonly accounts = new FakeAccountsFacade()) {}

  accepting(): void {
    this.outcome = (vendorId, subdomain) => this.accepted(vendorId, subdomain);
  }

  refusing(refusal: NameRefusal): void {
    this.outcome = (vendorId) => this.refusedWith(vendorId, refusal);
  }

  goUnreachable(): void {
    this.outcome = (vendorId) => this.refusedWith(vendorId, 'not-assigned');
  }

  answerLater(): void {
    this.answers.holdBack();
  }

  answer(): void {
    this.answers.release();
  }

  assign(vendorId: string, subdomain: string): void {
    this.inFlight.set(vendorId);
    this.refusedFor.set(null);
    this.answers.give(() => this.outcome(vendorId, subdomain));
  }

  private accepted(vendorId: string, subdomain: string): void {
    this.inFlight.set(null);
    this.accounts.assigned(vendorId, subdomain);
  }

  private refusedWith(vendorId: string, refusal: AssignmentRefusal): void {
    this.inFlight.set(null);
    this.refusedFor.set({ vendorId, refusal });
  }
}
