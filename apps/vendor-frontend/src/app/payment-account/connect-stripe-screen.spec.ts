import { ConnectStripeScreenPageObject } from './connect-stripe-screen.page-object';
import { FakePaymentAccountFacade } from './fake.payment-account.facade';
import { FakeLegalIdentityFacade } from '../legal-identity/fake.legal-identity.facade';
import { FakeStorefrontFacade } from '../storefront/fake.storefront.facade';
import { AccountPrefill } from './account-prefill';
import { someLegalIdentity } from './payment-account.contract';

function someStorefront(): FakeStorefrontFacade {
  const storefront = new FakeStorefrontFacade();
  storefront.view.set({
    name: 'Le Comptoir de Marie',
    description: 'Cuisine du marché',
    phone: '',
    imageReference: '',
    subdomain: 'comptoir-de-marie',
    published: true,
    cartePricesVisible: true,
  });
  return storefront;
}

function someMentionsLegales(): FakeLegalIdentityFacade {
  const legalIdentity = new FakeLegalIdentityFacade();
  legalIdentity.identity.set(someLegalIdentity);
  return legalIdentity;
}

describe('ConnectStripeScreen', () => {
  it('carries a vendor whose account Stripe has opened on to Stripe', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'confirmed', awaitingDetails: false });
    const page = await ConnectStripeScreenPageObject.render({ paymentAccount });

    page.continueOnStripe();

    expect(paymentAccount.continuedOnStripe).toBe(true);
  });

  it('says when Stripe could not be reached', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'confirmed', awaitingDetails: false });
    paymentAccount.goUnreachable();
    const page = await ConnectStripeScreenPageObject.render({ paymentAccount });

    page.continueOnStripe();

    expect(page.queryAlert()).toBeInTheDocument();
  });

  it('tries Stripe again once the vendor retries', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'confirmed', awaitingDetails: false });
    paymentAccount.goUnreachable();
    const page = await ConnectStripeScreenPageObject.render({ paymentAccount });
    page.continueOnStripe();
    paymentAccount.comeBack();

    page.retry();

    expect(page.queryAlert()).not.toBeInTheDocument();
  });

  it('offers a vendor with no account yet to correct their mentions légales first', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'not-started', awaitingDetails: false });

    const page = await ConnectStripeScreenPageObject.render({ paymentAccount });

    expect(page.queryMentionsLegalesLink()).toHaveAttribute('href', '/dashboard/legal-identity');
  });

  it('offers no correction once Stripe has opened the vendor’s account', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'confirmed', awaitingDetails: false });

    const page = await ConnectStripeScreenPageObject.render({ paymentAccount });

    expect(page.queryMentionsLegalesLink()).not.toBeInTheDocument();
  });

  it('keeps a vendor with no mentions légales from connecting', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'not-started', awaitingDetails: false });
    const legalIdentity = new FakeLegalIdentityFacade();
    legalIdentity.identity.set(null);

    const page = await ConnectStripeScreenPageObject.render({ paymentAccount, legalIdentity });

    expect(page.queryContinueOnStripe()).not.toBeInTheDocument();
  });

  it('loads the vendor’s mentions légales on arrival', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();

    await ConnectStripeScreenPageObject.render({ legalIdentity });

    expect(legalIdentity.loadCalled).toBe(true);
  });

  it('connects a vendor with no account yet with their mentions légales and storefront’s name', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    const page = await ConnectStripeScreenPageObject.render({
      paymentAccount,
      legalIdentity: someMentionsLegales(),
      storefront: someStorefront(),
    });

    page.continueOnStripe();

    expect(paymentAccount.connections.map(({ prefill }) => prefill.details())).toEqual([
      new AccountPrefill(someLegalIdentity, 'Le Comptoir de Marie').details(),
    ]);
  });

  it('loads the vendor’s storefront on arrival', async () => {
    const storefront = new FakeStorefrontFacade();

    await ConnectStripeScreenPageObject.render({ storefront });

    expect(storefront.loaded).toBe(true);
  });

  it('makes a new registration ID on each visit', async () => {
    const onFirstVisit = new FakePaymentAccountFacade();
    const firstVisit = await ConnectStripeScreenPageObject.render({ paymentAccount: onFirstVisit, legalIdentity: someMentionsLegales(), storefront: someStorefront() });
    firstVisit.continueOnStripe().leave();

    const onSecondVisit = new FakePaymentAccountFacade();
    const secondVisit = await ConnectStripeScreenPageObject.render({ paymentAccount: onSecondVisit, legalIdentity: someMentionsLegales(), storefront: someStorefront() });
    secondVisit.continueOnStripe();

    expect(onFirstVisit.connections[0].registrationId.value()).not.toBe(onSecondVisit.connections[0].registrationId.value());
  });

  it('shows the vendor their connection under way', async () => {
    const page = await ConnectStripeScreenPageObject.render({ legalIdentity: someMentionsLegales(), storefront: someStorefront() });

    page.continueOnStripe();

    expect(page.queryLoader()).toBeInTheDocument();
  });

  it('shows the connection under way, and no button, on a page loaded while a registration is open', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'started', awaitingDetails: false });

    const page = await ConnectStripeScreenPageObject.render({ paymentAccount, legalIdentity: someMentionsLegales(), storefront: someStorefront() });

    expect(page.queryLoader()).toBeInTheDocument();
    expect(page.queryContinueOnStripe()).not.toBeInTheDocument();
  });

  it('describes the connection under way as taking longer once it does', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'started', awaitingDetails: false });
    const page = await ConnectStripeScreenPageObject.render({ paymentAccount, legalIdentity: someMentionsLegales(), storefront: someStorefront() });
    const describedAtFirst = page.queryLoader()?.getAttribute('aria-describedby');

    paymentAccount.takeLonger();
    page.detectChanges();

    expect(describedAtFirst).toBeNull();
    expect(page.queryLoader()).toHaveAccessibleDescription();
  });

  it('offers the button, and shows no connection under way, on a page loaded after a registration failed', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'failed', awaitingDetails: false });

    const page = await ConnectStripeScreenPageObject.render({ paymentAccount, legalIdentity: someMentionsLegales(), storefront: someStorefront() });

    expect(page.queryContinueOnStripe()).toBeInTheDocument();
    expect(page.queryLoader()).not.toBeInTheDocument();
  });

  it('says when the connection failed', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.goUnreachable();
    const page = await ConnectStripeScreenPageObject.render({ paymentAccount, legalIdentity: someMentionsLegales(), storefront: someStorefront() });

    page.continueOnStripe();

    expect(page.queryAlert()).toBeInTheDocument();
    expect(page.queryLoader()).not.toBeInTheDocument();
  });

  it('connects again under the same registration once the vendor retries', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.goUnreachable();
    const page = await ConnectStripeScreenPageObject.render({ paymentAccount, legalIdentity: someMentionsLegales(), storefront: someStorefront() });
    page.continueOnStripe();
    paymentAccount.comeBack();

    page.retry();

    const [first, again] = paymentAccount.connections.map(({ registrationId }) => registrationId.value());
    expect(again).toBe(first);
  });
});
