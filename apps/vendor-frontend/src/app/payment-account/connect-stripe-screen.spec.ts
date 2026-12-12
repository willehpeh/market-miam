import { ConnectStripeScreenPageObject } from './connect-stripe-screen.page-object';
import { FakePaymentAccountFacade } from './fake.payment-account.facade';

describe('ConnectStripeScreen', () => {
  it('carries a vendor whose account Stripe has opened on to Stripe', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'confirmed' });
    const page = await ConnectStripeScreenPageObject.render({ paymentAccount });

    page.continueOnStripe();

    expect(paymentAccount.continuedOnStripe).toBe(true);
  });
});
