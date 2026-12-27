import { screen, within } from '@testing-library/angular';
import { FakeAuthFacade } from '../core/auth/fake.auth.facade';
import { FakeInvitationFacade } from '../invitations/fake.invitation.facade';
import { FakeAccountsFacade } from '../accounts/fake.accounts.facade';
import { FakeErasureFacade } from '../erasures/fake.erasure.facade';
import { FakeAssignmentFacade } from '../assignments/fake.assignment.facade';
import { FakeAlarmsFacade } from '../alarms/fake.alarms.facade';
import { EventSetAside } from '../events-set-aside/events-set-aside';
import { FakeEventsSetAsideFacade } from '../events-set-aside/fake.events-set-aside.facade';
import { OperatorPageObject } from './operator-page.page-object';

const ACME = { email: 'owner@acme.test', vendorId: 'acme-bakery', subdomain: 'acme' };
const BRIOCHE = { email: 'owner@brioche.test', vendorId: 'brioche-co', subdomain: null };
const CROISSANT = { email: 'owner@croissant.test', vendorId: 'croissant-co', subdomain: null };

describe('OperatorPage', () => {
  let auth: FakeAuthFacade;
  let invitations: FakeInvitationFacade;
  let accounts: FakeAccountsFacade;
  let erasures: FakeErasureFacade;
  let assignments: FakeAssignmentFacade;
  let alarms: FakeAlarmsFacade;
  let eventsSetAside: FakeEventsSetAsideFacade;

  beforeEach(() => {
    auth = new FakeAuthFacade();
    accounts = new FakeAccountsFacade();
    invitations = new FakeInvitationFacade(accounts);
    erasures = new FakeErasureFacade(accounts);
    assignments = new FakeAssignmentFacade(accounts);
    alarms = new FakeAlarmsFacade();
    eventsSetAside = new FakeEventsSetAsideFacade();
  });

  function open(): Promise<OperatorPageObject> {
    return OperatorPageObject.render({ auth, invitations, accounts, erasures, assignments, alarms, eventsSetAside });
  }

  async function signedIn(): Promise<OperatorPageObject> {
    const page = (await open()).signIn();
    accounts.load();
    return page.detectChanges();
  }

  it('offers to sign in when no one is', async () => {
    const page = await open();

    expect(page.signInButton()).toBeInTheDocument();
  });

  it('says it is loading while the sign-in is still pending', async () => {
    auth.status.set('pending');

    const page = await open();

    expect(screen.getByText('Loading', { exact: false })).toBeInTheDocument();
    expect(page.querySignInButton()).not.toBeInTheDocument();
  });

  it('starts the sign-in when asked', async () => {
    const page = await open();

    page.signIn();

    expect(auth.loginStarted).toBe(true);
  });

  it('shows who is signed in', async () => {
    await signedIn();

    expect(screen.getByText(FakeAuthFacade.USER_ID, { exact: false })).toBeInTheDocument();
  });

  it('lists each account with its storefront and its vendor id', async () => {
    accounts.with(
      { email: 'owner@acme.test', vendorId: 'acme-bakery', subdomain: 'acme' },
      { email: 'owner@brioche.test', vendorId: 'brioche-co', subdomain: null },
    );

    const page = await signedIn();

    expect(page.accounts()).toEqual([
      'owner@acme.test acme.marketmiam.fr acme-bakery',
      'owner@brioche.test no subdomain brioche-co',
    ]);
    expect(page.storefrontLink('acme.marketmiam.fr')).toHaveAttribute('href', 'https://acme.marketmiam.fr');
  });

  it('marks an account that is not a vendor, and one without an email', async () => {
    accounts.with(
      { email: 'operator@marketmiam.test', vendorId: null, subdomain: null },
      { email: null, vendorId: 'no-email-vendor', subdomain: null },
    );

    const page = await signedIn();

    expect(page.accounts()).toEqual([
      'operator@marketmiam.test not a vendor',
      'no email no subdomain no-email-vendor',
    ]);
  });

  // Its account opens once the processor has run (ADR 0060): until then it is an invitation.
  it('shows an invited vendor as invited, with its vendor id', async () => {
    accounts.with({ email: 'marie@example.com', vendorId: 'new-vendor', subdomain: null, invited: true });

    const page = await signedIn();

    expect(page.accounts()).toEqual(['marie@example.com invited new-vendor']);
  });

  // Their address waits for their first sign-in (ADR 0065).
  it("shows an invited vendor's storefront once assigned, still invited", async () => {
    accounts.with({ email: 'marie@example.com', vendorId: 'new-vendor', subdomain: 'chez-marie', invited: true });

    const page = await signedIn();

    expect(page.accounts()).toEqual(['marie@example.com invited chez-marie.marketmiam.fr new-vendor']);
  });

  it('says when there are no accounts', async () => {
    await signedIn();

    expect(screen.getByText('No accounts', { exact: false })).toBeInTheDocument();
  });

  it('says so when the accounts cannot be loaded', async () => {
    accounts.goUnreachable();

    await signedIn();

    expect(screen.getByText('The accounts could not be loaded', { exact: false })).toBeInTheDocument();
  });

  it('says it is loading the accounts', async () => {
    accounts.answerLater();

    await signedIn();

    expect(screen.getByText('Loading accounts', { exact: false })).toBeInTheDocument();
  });

  it('says so when the API refuses the sign-in, and offers no invitation', async () => {
    accounts.refuseTheSignIn();

    const page = await signedIn();

    expect(screen.getByText('The API refused this sign-in', { exact: false })).toBeInTheDocument();
    expect(page.queryAddressField()).not.toBeInTheDocument();
  });

  it('signs out', async () => {
    const page = await signedIn();

    page.signOut();

    expect(auth.loggedOut).toBe(true);
  });

  it('invites the vendor whose address is typed, listing them as invited', async () => {
    accounts.with(ACME);
    invitations.mintingVendorId('new-vendor');
    const page = await signedIn();

    await page.invite('marie@example.com');

    expect(page.accounts()).toEqual([
      'marie@example.com invited new-vendor',
      'owner@acme.test acme.marketmiam.fr acme-bakery',
    ]);
  });

  it('lets no one press Invite while an invitation is sending', async () => {
    invitations.answerLater();
    const page = await signedIn();
    expect(page.inviteButton()).toBeEnabled();

    await page.invite('marie@example.com');

    expect(page.inviteButton()).toBeDisabled();
  });

  it.each([
    ['email-in-use', 'An account already has this address'],
    ['invalid-email', "That isn't a valid email address"],
  ] as const)('says why the api refused an address (%s), keeping it to correct', async (refusal, message) => {
    invitations.refusing(refusal);
    const page = await signedIn();

    await page.invite('owner@acme.test');

    expect(screen.getByText(message, { exact: false })).toBeInTheDocument();
    expect(page.addressField()).toHaveValue('owner@acme.test');
  });

  it("says when an invitation couldn't be sent, keeping the address to retry", async () => {
    invitations.goUnreachable();
    const page = await signedIn();

    await page.invite('marie@example.com');

    expect(screen.getByText("The invitation couldn't be sent. Try again.", { exact: false })).toBeInTheDocument();
    expect(page.addressField()).toHaveValue('marie@example.com');
  });

  it('says whom the invitation went to, and clears the address for the next', async () => {
    const page = await signedIn();
    await page.invite('marie@example.com');

    expect(screen.getByText('Invitation sent to marie@example.com', { exact: false })).toBeInTheDocument();
    expect(page.addressField()).toHaveValue('');
  });

  // Their storefront's address, which their printed QR codes will carry (ADR 0065).
  it("assigns the subdomain typed on the row of a vendor with none, listing their storefront", async () => {
    accounts.with(ACME, BRIOCHE);
    const page = await signedIn();

    await page.assignSubdomain('owner@brioche.test', 'brioche');

    expect(page.accounts()).toEqual([
      'owner@acme.test acme.marketmiam.fr acme-bakery',
      'owner@brioche.test brioche.marketmiam.fr brioche-co',
    ]);
  });

  // A vendor keeps the subdomain they were given: their QR codes carry it (ADR 0065).
  it.each([
    ['a vendor who has one', ACME],
    ['an erased vendor', { ...BRIOCHE, erased: true as const }],
  ])('offers no subdomain to %s', async (_, account) => {
    accounts.with(account);
    const page = await signedIn();

    expect(page.querySubdomainField(account.email)).not.toBeInTheDocument();
  });

  // One assignment at a time: a second asked for while one is in flight would be ignored, so none
  // is offered until the api answers.
  it('disables every Assign button while an assignment is in flight', async () => {
    accounts.with(BRIOCHE, CROISSANT);
    assignments.answerLater();
    const page = await signedIn();

    await page.assignSubdomain('owner@brioche.test', 'brioche');

    expect(page.assignButton('owner@brioche.test')).toBeDisabled();
    expect(page.assignButton('owner@croissant.test')).toBeDisabled();
  });

  // Beside the row it concerns, the name still in its field, to correct or try again.
  it.each([
    ['taken', 'Not assigned: that subdomain is taken, or this vendor has one already.'],
    ['invalid', 'Not assigned: no storefront can have that subdomain.'],
  ] as const)('says why the api refused a subdomain (%s), beside its row', async (refusal, message) => {
    accounts.with(BRIOCHE, CROISSANT);
    assignments.refusing(refusal);
    const page = await signedIn();

    await page.assignSubdomain('owner@brioche.test', 'brioche');

    expect(page.accounts()).toEqual([
      `owner@brioche.test no subdomain brioche-co ${message}`,
      'owner@croissant.test no subdomain croissant-co',
    ]);
    expect(page.subdomainField('owner@brioche.test')).toHaveValue('brioche');
  });

  it("says beside its row when a subdomain couldn't be assigned, keeping the name to retry", async () => {
    accounts.with(BRIOCHE, CROISSANT);
    assignments.goUnreachable();
    const page = await signedIn();

    await page.assignSubdomain('owner@brioche.test', 'brioche');

    expect(page.accounts()).toEqual([
      'owner@brioche.test no subdomain brioche-co Not assigned: try again.',
      'owner@croissant.test no subdomain croissant-co',
    ]);
    expect(page.subdomainField('owner@brioche.test')).toHaveValue('brioche');
  });

  // Assign would otherwise give the name typed to whichever vendor's row took its place.
  it('keeps a name typed with its vendor when an invitation joins the list above them', async () => {
    accounts.with(BRIOCHE);
    invitations.mintingVendorId('new-vendor');
    const page = await signedIn();
    page.typeSubdomain('owner@brioche.test', 'brioche');

    await page.invite('marie@example.com');

    expect(page.subdomainField('owner@brioche.test')).toHaveValue('brioche');
    expect(page.subdomainField('marie@example.com')).toHaveValue('');
  });

  // Erasure cannot be undone (ADR 0058): the operator confirms it before it goes.
  it('erases a vendor once the operator confirms, listing them as erased', async () => {
    accounts.with(ACME);
    const page = await signedIn();

    page.askToErase('owner@acme.test').confirmErasure();

    expect(page.accounts()).toEqual(['owner@acme.test erased acme-bakery']);
  });

  // Its account closes once the processor has run: there is nothing left to erase (ADR 0063).
  it('shows an erased vendor as erased, with nothing left to erase', async () => {
    accounts.with({ ...ACME, erased: true });
    const page = await signedIn();

    expect(page.accounts()).toEqual(['owner@acme.test erased acme-bakery']);
    expect(page.queryEraseButton('owner@acme.test')).not.toBeInTheDocument();
  });

  // One erasure at a time: a second asked for while one is in flight would be ignored, so none is
  // offered until the api answers.
  it('disables every Erase button while an erasure is in flight', async () => {
    accounts.with(ACME, BRIOCHE);
    erasures.answerLater();
    const page = await signedIn();

    page.askToErase('owner@acme.test').confirmErasure();

    expect(page.eraseButton('owner@acme.test')).toBeDisabled();
    expect(page.eraseButton('owner@brioche.test')).toBeDisabled();
  });

  // Beside the row it concerns, whose Erase button is there to try again.
  it('says which vendor could not be erased, beside their row', async () => {
    accounts.with(ACME, BRIOCHE);
    erasures.goUnreachable();
    const page = await signedIn();

    page.askToErase('owner@acme.test').confirmErasure();

    expect(page.accounts()).toEqual([
      'owner@acme.test acme.marketmiam.fr acme-bakery Not erased: try again.',
      'owner@brioche.test no subdomain brioche-co',
    ]);
  });
  describe('the alarms', () => {
    const WRONG_CODES = { kind: 'wrong-codes', vendorId: 'acme-bakery', marketId: 'market-1', subdomain: 'acme', stall: 'Acme', market: 'Marché de Belleville', date: '2026-12-19', raisedAt: '2026-12-19T08:40:00.000Z' } as const;
    const CAPTURED = { kind: 'payment-captured-by-hand', vendorId: 'lina', marketId: 'market-2', subdomain: 'chez-lina', stall: 'Chez Lina', market: 'Marché d’Aligre', date: '2026-12-26', raisedAt: '2026-12-26T10:46:00.000Z', paymentId: 'pi_test_1' } as const;

    async function signedInWithAlarms(): Promise<OperatorPageObject> {
      const page = await signedIn();
      alarms.load();
      return page.detectChanges();
    }

    it('lists each alarm with its stall, its market, the market day, and the payment captured by hand', async () => {
      alarms.with(CAPTURED, WRONG_CODES);

      const page = await signedInWithAlarms();

      const [captured, wrongCodes] = page.alarms();
      expect(page.alarms()).toHaveLength(2);
      for (const fact of ['chez-lina', 'Marché d’Aligre', '2026-12-26', 'pi_test_1']) {
        expect(captured).toContain(fact);
      }
      for (const fact of ['acme', 'Marché de Belleville', '2026-12-19']) {
        expect(wrongCodes).toContain(fact);
      }
    });

    it('lists an alarm whose stall can no longer be found with its vendor’s ID', async () => {
      alarms.with({ kind: 'wrong-codes', vendorId: 'vendor-gone', marketId: 'market-1', date: '2026-12-19', raisedAt: '2026-12-19T08:40:00.000Z' });

      const page = await signedInWithAlarms();

      expect(page.alarms()[0]).toContain('vendor-gone');
    });

    it('says so while there is no alarm', async () => {
      const page = await signedInWithAlarms();

      expect(page.alarms()).toEqual([]);
      expect(within(page.alarmsSection()).getByRole('status')).toBeInTheDocument();
    });

    it('says so when the alarms could not be loaded', async () => {
      alarms.goUnreachable();

      const page = await signedInWithAlarms();

      expect(within(page.alarmsSection()).getByRole('alert')).toBeInTheDocument();
    });

    it('offers no alarms to a sign-in the API refused', async () => {
      accounts.refuseTheSignIn();

      const page = await signedIn();

      expect(page.queryAlarmsSection()).not.toBeInTheDocument();
    });
  });

  describe('the events set aside', () => {
    const CAPTURE: EventSetAside = {
      processor: 'captures-payments',
      position: 412,
      tries: 7,
      setAsideAt: '2026-12-27T09:00:00.000Z',
      error: { type: 'CaptureRefusedError', code: 'payment_intent_unexpected_state' },
      eventType: 'OrderAccepted',
      vendorId: 'acme-bakery',
    };
    const NOTICE: EventSetAside = {
      processor: 'checks-payment-accounts',
      position: 498,
      tries: 8,
      setAsideAt: '2026-12-27T10:30:00.000Z',
      error: { type: 'AccountReadRefusedByStripeError' },
      eventType: 'PaymentAccountUpdateDetected',
    };

    async function signedInWithEventsSetAside(): Promise<OperatorPageObject> {
      const page = await signedIn();
      eventsSetAside.load();
      return page.detectChanges();
    }

    it('lists each event set aside with its processor, its event, its vendor when it has one, its tries and its error', async () => {
      eventsSetAside.with(CAPTURE, NOTICE);

      const page = await signedInWithEventsSetAside();

      const [capture, notice] = page.eventsSetAside();
      expect(page.eventsSetAside()).toHaveLength(2);
      for (const fact of ['captures-payments', 'OrderAccepted', 'acme-bakery', '7', 'CaptureRefusedError', 'payment_intent_unexpected_state']) {
        expect(capture).toContain(fact);
      }
      for (const fact of ['checks-payment-accounts', 'PaymentAccountUpdateDetected', '8', 'AccountReadRefusedByStripeError']) {
        expect(notice).toContain(fact);
      }
    });

    it('asks to run again the event whose Run again is pressed', async () => {
      eventsSetAside.with(CAPTURE, NOTICE);

      (await signedInWithEventsSetAside()).runAgain(NOTICE);

      expect(eventsSetAside.ranAgain()).toEqual([NOTICE]);
    });

    it('asks to dismiss the event whose Dismiss is pressed', async () => {
      eventsSetAside.with(CAPTURE, NOTICE);

      (await signedInWithEventsSetAside()).dismiss(CAPTURE);

      expect(eventsSetAside.dismissed()).toEqual([CAPTURE]);
    });

    it('lets no one press Run again or Dismiss while one of them is in flight', async () => {
      eventsSetAside.with(CAPTURE, NOTICE);
      const page = await signedInWithEventsSetAside();
      eventsSetAside.answerLater();

      page.runAgain(CAPTURE);

      for (const button of [page.runAgainButton(CAPTURE), page.dismissButton(CAPTURE), page.runAgainButton(NOTICE), page.dismissButton(NOTICE)]) {
        expect(button).toBeDisabled();
      }
    });

    it('says so while no event is set aside', async () => {
      const page = await signedInWithEventsSetAside();

      expect(page.eventsSetAside()).toEqual([]);
      expect(within(page.eventsSetAsideSection()).getByRole('status')).toBeInTheDocument();
    });

    it('says it is loading the events set aside', async () => {
      eventsSetAside.answerLater();

      const page = await signedInWithEventsSetAside();

      expect(within(page.eventsSetAsideSection()).getByText('Loading', { exact: false })).toBeInTheDocument();
    });

    it('says so when the events set aside could not be loaded', async () => {
      eventsSetAside.goUnreachable();

      const page = await signedInWithEventsSetAside();

      expect(within(page.eventsSetAsideSection()).getByRole('alert')).toBeInTheDocument();
    });

    it('says, on its row, which event could not be run again or dismissed', async () => {
      eventsSetAside.with(CAPTURE, NOTICE);
      eventsSetAside.failActions();

      const page = (await signedInWithEventsSetAside()).dismiss(NOTICE);

      const [capture, notice] = within(page.eventsSetAsideSection()).getAllByRole('listitem');
      expect(within(notice).getByRole('alert')).toBeInTheDocument();
      expect(within(capture).queryByRole('alert')).not.toBeInTheDocument();
    });

    it('offers no events set aside to a sign-in the API refused', async () => {
      accounts.refuseTheSignIn();

      const page = await signedIn();

      expect(page.queryEventsSetAsideSection()).not.toBeInTheDocument();
    });
  });
});
