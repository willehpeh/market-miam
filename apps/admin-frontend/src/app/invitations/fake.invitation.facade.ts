import { signal } from '@angular/core';
import { InvitationFacade } from './invitation.facade';
import { AddressRefusal, InvitationRefusal } from './invitations';
import { FakeAccountsFacade } from '../accounts/fake.accounts.facade';
import { Answers } from '../core/answers';

export class FakeInvitationFacade implements InvitationFacade {
  private readonly inFlight = signal(false);
  private readonly refused = signal<InvitationRefusal | null>(null);
  private readonly sentToAddress = signal<string | null>(null);
  private readonly answers = new Answers();
  private outcome = (email: string): void => this.accepted(email, 'new-vendor');

  readonly sending = this.inFlight.asReadonly();
  readonly refusal = this.refused.asReadonly();
  readonly sentTo = this.sentToAddress.asReadonly();

  constructor(private readonly accounts = new FakeAccountsFacade()) {}

  mintingVendorId(vendorId: string): void {
    this.outcome = (email) => this.accepted(email, vendorId);
  }

  refusing(refusal: AddressRefusal): void {
    this.outcome = () => this.refusedWith(refusal);
  }

  goUnreachable(): void {
    this.outcome = () => this.refusedWith('not-sent');
  }

  answerLater(): void {
    this.answers.holdBack();
  }

  answer(): void {
    this.answers.release();
  }

  invite(email: string): void {
    this.inFlight.set(true);
    this.refused.set(null);
    this.answers.give(() => this.outcome(email));
  }

  private accepted(email: string, vendorId: string): void {
    this.inFlight.set(false);
    this.sentToAddress.set(email);
    this.accounts.invited(email, vendorId);
  }

  private refusedWith(refusal: InvitationRefusal): void {
    this.inFlight.set(false);
    this.refused.set(refusal);
  }
}
