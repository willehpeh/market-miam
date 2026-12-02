import { FakeAccountsFacade } from '../accounts/fake.accounts.facade';
import { AccountListing } from '../accounts/accounts';
import { FakeInvitationFacade } from '../invitations/fake.invitation.facade';
import { AddressRefusal } from '../invitations/invitations';
import { FakeErasureFacade } from '../erasures/fake.erasure.facade';
import { FakeAssignmentFacade } from '../assignments/fake.assignment.facade';
import { NameRefusal } from '../assignments/assignments';
import { OperatorApiAnswers, operatorContract } from './operator.contract';

class FakeOperatorApiAnswers implements OperatorApiAnswers {
  constructor(
    private readonly accounts: FakeAccountsFacade,
    private readonly invitations: FakeInvitationFacade,
    private readonly erasures: FakeErasureFacade,
    private readonly assignments: FakeAssignmentFacade,
  ) {}

  answersTheLoadWith(...accounts: AccountListing[]): void {
    this.accounts.holding(...accounts);
    this.accounts.answer();
  }

  failsTheLoad(): void {
    this.accounts.goUnreachable();
    this.accounts.answer();
  }

  refusesTheSignIn(): void {
    this.accounts.refuseTheSignIn();
    this.accounts.answer();
  }

  acceptsTheInvitation(vendorId: string): void {
    this.invitations.mintingVendorId(vendorId);
    this.invitations.answer();
  }

  refusesTheAddress(refusal: AddressRefusal): void {
    this.invitations.refusing(refusal);
    this.invitations.answer();
  }

  failsTheInvitation(): void {
    this.invitations.goUnreachable();
    this.invitations.answer();
  }

  acceptsTheErasureOf(): void {
    this.erasures.accepting();
    this.erasures.answer();
  }

  failsTheErasureOf(): void {
    this.erasures.goUnreachable();
    this.erasures.answer();
  }

  acceptsTheAssignmentOf(): void {
    this.assignments.accepting();
    this.assignments.answer();
  }

  refusesTheNameOf(_: string, refusal: NameRefusal): void {
    this.assignments.refusing(refusal);
    this.assignments.answer();
  }

  failsTheAssignmentOf(): void {
    this.assignments.goUnreachable();
    this.assignments.answer();
  }
}

operatorContract('the fakes', () => {
  const accounts = new FakeAccountsFacade();
  const invitations = new FakeInvitationFacade(accounts);
  const erasures = new FakeErasureFacade(accounts);
  const assignments = new FakeAssignmentFacade(accounts);
  for (const fake of [accounts, invitations, erasures, assignments]) {
    fake.answerLater();
  }
  return { accounts, invitations, erasures, assignments, api: new FakeOperatorApiAnswers(accounts, invitations, erasures, assignments) };
});
