import { onTestFinished } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FakeOperatorApi } from '../core/http/fake-operator-api';
import { provideState, provideStore, Store } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { Accounts } from './accounts';
import { HttpAccounts } from './http.accounts';
import { accountsFeature } from './accounts.state';
import { AccountsEffects } from './accounts.effects';
import { LoginSuccess } from '../core/auth/auth.state';
import { AccountsFacade } from './accounts.facade';
import { StoreAccountsFacade } from './store.accounts.facade';
import { Invitations } from '../invitations/invitations';
import { HttpInvitations } from '../invitations/http.invitations';
import { invitationFeature } from '../invitations/invitation.state';
import { InvitationEffects } from '../invitations/invitation.effects';
import { InvitationFacade } from '../invitations/invitation.facade';
import { StoreInvitationFacade } from '../invitations/store.invitation.facade';
import { Erasures } from '../erasures/erasures';
import { HttpErasures } from '../erasures/http.erasures';
import { erasureFeature } from '../erasures/erasure.state';
import { ErasureEffects } from '../erasures/erasure.effects';
import { ErasureFacade } from '../erasures/erasure.facade';
import { StoreErasureFacade } from '../erasures/store.erasure.facade';
import { Assignments } from '../assignments/assignments';
import { HttpAssignments } from '../assignments/http.assignments';
import { assignmentFeature } from '../assignments/assignment.state';
import { AssignmentEffects } from '../assignments/assignment.effects';
import { AssignmentFacade } from '../assignments/assignment.facade';
import { StoreAssignmentFacade } from '../assignments/store.assignment.facade';

import { OperatorApiAnswers, operatorContract, OperatorFacades } from '../operator/operator.contract';
import { AccountListing } from './accounts';
import { AddressRefusal } from '../invitations/invitations';
import { NameRefusal } from '../assignments/assignments';

const ADDRESS_REFUSALS = { 'email-in-use': 409, 'invalid-email': 400 } as const;
const NAME_REFUSALS = { taken: 409, invalid: 400 } as const;

class StoreOperatorApiAnswers implements OperatorApiAnswers {
  constructor(private readonly api: FakeOperatorApi) {}

  answersTheLoadWith(...accounts: AccountListing[]): void {
    this.api.accounts().answer(accounts);
  }

  failsTheLoad(): void {
    this.api.accounts().fail();
  }

  refusesTheSignIn(): void {
    this.api.accounts().refuse(401);
  }

  acceptsTheInvitation(vendorId: string): void {
    this.api.invitation().accept({ vendorId });
  }

  refusesTheAddress(refusal: AddressRefusal): void {
    this.api.invitation().refuse(ADDRESS_REFUSALS[refusal]);
  }

  failsTheInvitation(): void {
    this.api.invitation().fail();
  }

  acceptsTheErasureOf(vendorId: string): void {
    this.api.erasureOf(vendorId).accept();
  }

  failsTheErasureOf(vendorId: string): void {
    this.api.erasureOf(vendorId).fail();
  }

  acceptsTheAssignmentOf(vendorId: string): void {
    this.api.assignmentOf(vendorId).noContent();
  }

  refusesTheNameOf(vendorId: string, refusal: NameRefusal): void {
    this.api.assignmentOf(vendorId).refuse(NAME_REFUSALS[refusal]);
  }

  failsTheAssignmentOf(vendorId: string): void {
    this.api.assignmentOf(vendorId).fail();
  }
}

function storeFacades(): OperatorFacades & { http: FakeOperatorApi } {
  TestBed.configureTestingModule({
    providers: [
      { provide: Accounts, useClass: HttpAccounts },
      { provide: Invitations, useClass: HttpInvitations },
      { provide: Erasures, useClass: HttpErasures },
      { provide: Assignments, useClass: HttpAssignments },
      provideStore(),
      provideState(accountsFeature),
      provideState(invitationFeature),
      provideState(erasureFeature),
      provideState(assignmentFeature),
      provideEffects(AccountsEffects, InvitationEffects, ErasureEffects, AssignmentEffects),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: AccountsFacade, useClass: StoreAccountsFacade },
      { provide: InvitationFacade, useClass: StoreInvitationFacade },
      { provide: ErasureFacade, useClass: StoreErasureFacade },
      { provide: AssignmentFacade, useClass: StoreAssignmentFacade },
    ],
  });
  const http = new FakeOperatorApi(TestBed.inject(HttpTestingController));
  onTestFinished(() => http.verify());
  return {
    accounts: TestBed.inject(AccountsFacade),
    invitations: TestBed.inject(InvitationFacade),
    erasures: TestBed.inject(ErasureFacade),
    assignments: TestBed.inject(AssignmentFacade),
    api: new StoreOperatorApiAnswers(http),
    http,
  };
}

// The operator page's features from their facades to the operator API (ADR 0061): the account
// list, the invitations that join it, the erasures that mark it and the subdomain assignments
// that fill it in.
describe('Operator facades over the store and the operator API', () => {
  operatorContract('the store', storeFacades);

  // What only the store knows: the requests it sends.
  describe('requests', () => {
    let facades: ReturnType<typeof storeFacades>;

    beforeEach(() => {
      facades = storeFacades();
    });

    it('asks for the accounts once someone signs in', () => {
      TestBed.inject(Store).dispatch(LoginSuccess({ userId: 'github|1' }));

      facades.http.accounts().answer([]);
    });

    it('asks for the accounts with a GET', () => {
      facades.accounts.load();

      const request = facades.http.accounts();
      expect(request.method).toBe('GET');
      request.answer([]);
    });

    // The account list passes the operator guard, as every operator route does: its 401 or 403
    // is the API refusing this sign-in, not a list that failed to load.
    it('takes a 403 as the API refusing the sign-in, as it takes a 401', () => {
      facades.accounts.load();
      facades.http.accounts().refuse(403);

      expect(facades.accounts.refused()).toBe(true);
      expect(facades.accounts.failed()).toBe(false);
    });
  });
});
