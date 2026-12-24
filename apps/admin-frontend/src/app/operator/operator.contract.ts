import { beforeEach, describe, expect, it } from 'vitest';
import { AccountsFacade } from '../accounts/accounts.facade';
import { AccountListing } from '../accounts/accounts';
import { InvitationFacade } from '../invitations/invitation.facade';
import { AddressRefusal } from '../invitations/invitations';
import { ErasureFacade } from '../erasures/erasure.facade';
import { AssignmentFacade } from '../assignments/assignment.facade';
import { NameRefusal } from '../assignments/assignments';

export interface OperatorApiAnswers {
  answersTheLoadWith(...accounts: AccountListing[]): void;
  failsTheLoad(): void;
  refusesTheSignIn(): void;
  acceptsTheInvitation(vendorId: string): void;
  refusesTheAddress(refusal: AddressRefusal): void;
  failsTheInvitation(): void;
  acceptsTheErasureOf(vendorId: string): void;
  failsTheErasureOf(vendorId: string): void;
  acceptsTheAssignmentOf(vendorId: string): void;
  refusesTheNameOf(vendorId: string, refusal: NameRefusal): void;
  failsTheAssignmentOf(vendorId: string): void;
}

export interface OperatorFacades {
  accounts: AccountsFacade;
  invitations: InvitationFacade;
  erasures: ErasureFacade;
  assignments: AssignmentFacade;
  api: OperatorApiAnswers;
}

const ACME = { email: 'owner@acme.test', vendorId: 'acme-bakery', subdomain: 'acme' };
const BRIOCHE = { email: 'owner@brioche.test', vendorId: 'brioche-co', subdomain: null };

export function operatorContract(name: string, create: () => OperatorFacades): void {
  describe(`Operator facades contract: ${name}`, () => {
    let accounts: AccountsFacade;
    let invitations: InvitationFacade;
    let erasures: ErasureFacade;
    let assignments: AssignmentFacade;
    let api: OperatorApiAnswers;

    beforeEach(() => {
      ({ accounts, invitations, erasures, assignments, api } = create());
    });

    describe('accounts', () => {
      it('lists the accounts the api answers with', () => {
        accounts.load();
        api.answersTheLoadWith(ACME);

        expect(accounts.accounts()).toEqual([ACME]);
      });

      it('reports loading while the accounts are in flight, and only then', () => {
        expect(accounts.loading()).toBe(false);

        accounts.load();
        expect(accounts.loading()).toBe(true);

        api.answersTheLoadWith(ACME);
        expect(accounts.loading()).toBe(false);
      });

      it('reports a failure to load, and starts the next attempt without it', () => {
        accounts.load();
        api.failsTheLoad();

        expect(accounts.failed()).toBe(true);
        expect(accounts.loading()).toBe(false);

        accounts.load();
        expect(accounts.failed()).toBe(false);
        api.answersTheLoadWith(ACME);
      });

      it('reports the sign-in refused, not a list that failed to load', () => {
        accounts.load();
        api.refusesTheSignIn();

        expect(accounts.refused()).toBe(true);
        expect(accounts.failed()).toBe(false);
        expect(accounts.loading()).toBe(false);
      });

      it('lists a vendor as invited once the api accepts the invitation, in their place by address', () => {
        accounts.load();
        api.answersTheLoadWith(ACME);

        invitations.invite('marie@example.com');
        api.acceptsTheInvitation('new-vendor');

        expect(accounts.accounts()).toEqual([
          { email: 'marie@example.com', vendorId: 'new-vendor', subdomain: null, invited: true },
          ACME,
        ]);
      });

      it('replaces an invited row with what the api answers at the next load', () => {
        accounts.load();
        api.answersTheLoadWith(ACME);
        invitations.invite('marie@example.com');
        api.acceptsTheInvitation('new-vendor');

        accounts.load();
        const opened = { email: 'marie@example.com', vendorId: 'new-vendor', subdomain: null };
        api.answersTheLoadWith(opened, ACME);

        expect(accounts.accounts()).toEqual([opened, ACME]);
      });

      it('lists a vendor as erased once the api accepts the erasure', () => {
        accounts.load();
        api.answersTheLoadWith(ACME, BRIOCHE);

        erasures.erase('acme-bakery');
        api.acceptsTheErasureOf('acme-bakery');

        expect(accounts.accounts()).toEqual([{ ...ACME, erased: true }, BRIOCHE]);
      });

      it("lists a vendor's storefront once the api accepts the assignment", () => {
        accounts.load();
        api.answersTheLoadWith(ACME, BRIOCHE);

        assignments.assign('brioche-co', 'brioche');
        api.acceptsTheAssignmentOf('brioche-co');

        expect(accounts.accounts()).toEqual([ACME, { ...BRIOCHE, subdomain: 'brioche' }]);
      });

      it('lists the subdomain in lower case, as the api records it', () => {
        accounts.load();
        api.answersTheLoadWith(BRIOCHE);

        assignments.assign('brioche-co', 'Brioche');
        api.acceptsTheAssignmentOf('brioche-co');

        expect(accounts.accounts()).toEqual([{ ...BRIOCHE, subdomain: 'brioche' }]);
      });
    });

    describe('invitations', () => {
      it('reports whom the invitation went to once the api accepts it', () => {
        invitations.invite('marie@example.com');
        api.acceptsTheInvitation('new-vendor');

        expect(invitations.sentTo()).toBe('marie@example.com');
      });

      it('reports sending while the invitation is in flight, and only then', () => {
        expect(invitations.sending()).toBe(false);

        invitations.invite('marie@example.com');
        expect(invitations.sending()).toBe(true);

        api.acceptsTheInvitation('new-vendor');
        expect(invitations.sending()).toBe(false);
      });

      it.each(['email-in-use', 'invalid-email'] as const)('reports an address the api refuses as %s, and stops sending', (refusal) => {
        invitations.invite('owner@acme.test');
        api.refusesTheAddress(refusal);

        expect(invitations.refusal()).toBe(refusal);
        expect(invitations.sending()).toBe(false);
        expect(invitations.sentTo()).toBeNull();
      });

      it('reports an invitation not sent for any other reason, and stops sending', () => {
        invitations.invite('marie@example.com');
        api.failsTheInvitation();

        expect(invitations.refusal()).toBe('not-sent');
        expect(invitations.sending()).toBe(false);
      });

      it('forgets a refusal when the next invitation starts', () => {
        invitations.invite('owner@acme.test');
        api.refusesTheAddress('email-in-use');

        invitations.invite('marie@example.com');

        expect(invitations.refusal()).toBeNull();
        api.acceptsTheInvitation('new-vendor');
      });
    });

    describe('erasures', () => {
      it('reports whose erasure is in flight, and only while it is', () => {
        expect(erasures.erasing()).toBeNull();

        erasures.erase('acme-bakery');
        expect(erasures.erasing()).toBe('acme-bakery');

        api.acceptsTheErasureOf('acme-bakery');
        expect(erasures.erasing()).toBeNull();
      });

      it('reports whose erasure failed, until the next one starts', () => {
        erasures.erase('acme-bakery');
        api.failsTheErasureOf('acme-bakery');

        expect(erasures.failed()).toBe('acme-bakery');
        expect(erasures.erasing()).toBeNull();

        erasures.erase('acme-bakery');
        expect(erasures.failed()).toBeNull();
        api.acceptsTheErasureOf('acme-bakery');
      });
    });

    describe('assignments', () => {
      it('reports whose assignment is in flight, and only while it is', () => {
        expect(assignments.assigning()).toBeNull();

        assignments.assign('brioche-co', 'brioche');
        expect(assignments.assigning()).toBe('brioche-co');

        api.acceptsTheAssignmentOf('brioche-co');
        expect(assignments.assigning()).toBeNull();
      });

      it.each(['taken', 'invalid'] as const)('reports a name the api refuses as %s, until the next assignment starts', (refusal) => {
        assignments.assign('brioche-co', 'brioche');
        api.refusesTheNameOf('brioche-co', refusal);

        expect(assignments.refused()).toEqual({ vendorId: 'brioche-co', refusal });
        expect(assignments.assigning()).toBeNull();

        assignments.assign('brioche-co', 'brioche-co');
        expect(assignments.refused()).toBeNull();
        api.acceptsTheAssignmentOf('brioche-co');
      });

      it('reports an assignment that failed as not assigned, and takes the next', () => {
        assignments.assign('brioche-co', 'brioche');
        api.failsTheAssignmentOf('brioche-co');

        expect(assignments.refused()).toEqual({ vendorId: 'brioche-co', refusal: 'not-assigned' });
        expect(assignments.assigning()).toBeNull();

        assignments.assign('brioche-co', 'brioche');
        api.acceptsTheAssignmentOf('brioche-co');
      });
    });
  });
}
