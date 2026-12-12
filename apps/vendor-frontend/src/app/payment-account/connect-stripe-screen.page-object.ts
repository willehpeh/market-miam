import { render, RenderResult, screen } from '@testing-library/angular';
import { provideRouter } from '@angular/router';
import { PageObject } from '../core/page-object';
import { ConnectStripeScreen } from './connect-stripe-screen';
import { PaymentAccountFacade } from './payment-account.facade';
import { FakePaymentAccountFacade } from './fake.payment-account.facade';

// Connecting the vendor's Stripe account: what we send Stripe, and on to Stripe's own page.
export class ConnectStripeScreenPageObject extends PageObject<ConnectStripeScreen> {
  private constructor(view: RenderResult<ConnectStripeScreen>) {
    super(view);
  }

  static async render({ paymentAccount = new FakePaymentAccountFacade() }: { paymentAccount?: PaymentAccountFacade } = {}) {
    const view = await render(ConnectStripeScreen, {
      providers: [provideRouter([]), { provide: PaymentAccountFacade, useValue: paymentAccount }],
    });
    return new ConnectStripeScreenPageObject(view);
  }

  queryMentionsLegalesLink(): HTMLElement | null {
    return screen.queryByRole('link', { name: /mentions légales/i });
  }

  queryAlert(): HTMLElement | null {
    return screen.queryByRole('alert');
  }

  retry(): this {
    return this.press(screen.getByRole('button', { name: /réessayer/i }));
  }

  continueOnStripe(): this {
    return this.press(screen.getByRole('button', { name: /continuer sur stripe/i }));
  }
}
