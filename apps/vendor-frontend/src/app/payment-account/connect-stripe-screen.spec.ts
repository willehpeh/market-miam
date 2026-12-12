import { Component } from '@angular/core';
import { fireEvent, render, screen } from '@testing-library/angular';
import { provideRouter } from '@angular/router';
import { PaymentAccountFacade } from './payment-account.facade';
import { FakePaymentAccountFacade } from './fake.payment-account.facade';

@Component({ template: '' })
class ConnectStripeScreen {}

describe('ConnectStripeScreen', () => {
  it('carries a vendor whose account Stripe has opened on to Stripe', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.answering({ canTakePayments: false, registration: 'confirmed' });
    await render(ConnectStripeScreen, { providers: [provideRouter([]), { provide: PaymentAccountFacade, useValue: paymentAccount }] });

    fireEvent.click(screen.getByRole('button', { name: /continuer sur stripe/i }));

    expect(paymentAccount.continuedOnStripe).toBe(true);
  });
});
