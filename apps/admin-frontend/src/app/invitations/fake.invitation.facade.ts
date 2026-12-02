import { signal } from '@angular/core';
import { InvitationFacade } from './invitation.facade';
import { AddressRefusal, InvitationRefusal } from './invitations';
import { FakeAccountsFacade } from '../accounts/fake.accounts.facade';
import { Answers } from '../core/answers';

export class FakeInvitationFacade implements InvitationFacade {
  readonly sending = signal(false);
  readonly refusal = signal<InvitationRefusal | null>(null);
  readonly sentTo = signal<string | null>(null);
  readonly invited: string[] = [];
  private readonly answers = new Answers();
  private outcome = (email: string): void => this.accepted(email, 'new-vendor');

  constructor(private readonly accounts = new FakeAccountsFacade()) {}

  mintingVendorId(vendorId: string): void {
    this.outcome = (email) => this.accepted(email, vendorId);
  }

  refusing(refusal: AddressRefusal): void {
    this.outcome = () => this.refused(refusal);
  }

  goUnreachable(): void {
    this.outcome = () => this.refused('not-sent');
  }

  answerLater(): void {
    this.answers.holdBack();
  }

  answer(): void {
    this.answers.release();
  }

  invite(email: string): void {
    this.invited.push(email);
    this.sending.set(true);
    this.refusal.set(null);
    this.answers.give(() => this.outcome(email));
  }

  private accepted(email: string, vendorId: string): void {
    this.sending.set(false);
    this.sentTo.set(email);
    this.accounts.invited(email, vendorId);
  }

  private refused(refusal: InvitationRefusal): void {
    this.sending.set(false);
    this.refusal.set(refusal);
  }
}
