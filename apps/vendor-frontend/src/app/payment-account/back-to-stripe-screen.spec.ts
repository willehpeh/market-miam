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
});
