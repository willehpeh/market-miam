import { BackToStripeScreenPageObject } from './back-to-stripe-screen.page-object';
import { FakePaymentAccountFacade } from './fake.payment-account.facade';

describe('BackToStripeScreen', () => {
  it('sends the vendor back to Stripe on arrival', async () => {
    const paymentAccount = new FakePaymentAccountFacade();

    await BackToStripeScreenPageObject.render({ paymentAccount });

    expect(paymentAccount.continuedOnStripe).toBe(true);
  });

  it('shows the vendor it is on its way to Stripe', async () => {
    const page = await BackToStripeScreenPageObject.render();

    expect(page.queryLoader()).toBeInTheDocument();
  });

  it('says when Stripe could not be reached, in place of the loader', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.goUnreachable();

    const page = await BackToStripeScreenPageObject.render({ paymentAccount });

    expect(page.queryAlert()).toBeInTheDocument();
    expect(page.queryLoader()).not.toBeInTheDocument();
  });

  it('asks Stripe again once the vendor retries', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.goUnreachable();
    const page = await BackToStripeScreenPageObject.render({ paymentAccount });
    paymentAccount.comeBack();

    page.retry();

    expect(page.queryAlert()).not.toBeInTheDocument();
    expect(page.queryLoader()).toBeInTheDocument();
  });
});
