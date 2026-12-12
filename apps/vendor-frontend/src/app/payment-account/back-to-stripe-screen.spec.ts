import { render } from '@testing-library/angular';
import { provideRouter } from '@angular/router';
import { PaymentAccountFacade } from './payment-account.facade';
import { FakePaymentAccountFacade } from './fake.payment-account.facade';
import { BackToStripeScreen } from './back-to-stripe-screen';

describe('BackToStripeScreen', () => {
  it('sends the vendor back to Stripe on arrival', async () => {
    const paymentAccount = new FakePaymentAccountFacade();

    await render(BackToStripeScreen, { providers: [provideRouter([]), { provide: PaymentAccountFacade, useValue: paymentAccount }] });

    expect(paymentAccount.continuedOnStripe).toBe(true);
  });
});
