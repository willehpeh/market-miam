import { ConnectStripeScreenPageObject } from './connect-stripe-screen.page-object';
import { FakePaymentAccountFacade } from './fake.payment-account.facade';
import { FakeLegalIdentityFacade } from '../legal-identity/fake.legal-identity.facade';

describe('ConnectStripeScreen', () => {
  it('carries a vendor whose account Stripe has opened on to Stripe', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'confirmed' });
    const page = await ConnectStripeScreenPageObject.render({ paymentAccount });

    page.continueOnStripe();

    expect(paymentAccount.continuedOnStripe).toBe(true);
  });

  it('says when Stripe could not be reached', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'confirmed' });
    paymentAccount.goUnreachable();
    const page = await ConnectStripeScreenPageObject.render({ paymentAccount });

    page.continueOnStripe();

    expect(page.queryAlert()).toBeInTheDocument();
  });

  it('tries Stripe again once the vendor retries', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'confirmed' });
    paymentAccount.goUnreachable();
    const page = await ConnectStripeScreenPageObject.render({ paymentAccount });
    page.continueOnStripe();
    paymentAccount.comeBack();

    page.retry();

    expect(page.queryAlert()).not.toBeInTheDocument();
  });

  it('offers a vendor with no account yet to correct their mentions légales first', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'not-started' });

    const page = await ConnectStripeScreenPageObject.render({ paymentAccount });

    expect(page.queryMentionsLegalesLink()).toHaveAttribute('href', '/dashboard/legal-identity');
  });

  it('offers no correction once Stripe has opened the vendor’s account', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'confirmed' });

    const page = await ConnectStripeScreenPageObject.render({ paymentAccount });

    expect(page.queryMentionsLegalesLink()).not.toBeInTheDocument();
  });

  it('keeps a vendor with no mentions légales from connecting', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'not-started' });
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
});
