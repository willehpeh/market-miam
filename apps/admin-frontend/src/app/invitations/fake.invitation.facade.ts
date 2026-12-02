import { signal } from '@angular/core';
import { InvitationFacade } from './invitation.facade';
import { AddressRefusal, InvitationRefusal } from './invitations';
import { FakeAccountsFacade } from '../accounts/fake.accounts.facade';

export class FakeInvitationFacade implements InvitationFacade {
  readonly sending = signal(false);
  readonly refusal = signal<InvitationRefusal | null>(null);
  readonly sentTo = signal<string | null>(null);
  readonly invited: string[] = [];

  constructor(private readonly accounts = new FakeAccountsFacade()) {}

  mintingVendorId(vendorId: string): void {}

  refusing(refusal: AddressRefusal): void {}

  goUnreachable(): void {}

  answerLater(): void {}

  answer(): void {}

  invite(email: string): void {
    this.invited.push(email);
  }
}
