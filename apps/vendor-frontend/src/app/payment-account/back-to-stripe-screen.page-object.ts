import { render, RenderResult, screen } from '@testing-library/angular';
import { provideRouter } from '@angular/router';
import { PageObject } from '../core/page-object';
import { BackToStripeScreen } from './back-to-stripe-screen';
import { PaymentAccountFacade } from './payment-account.facade';
import { FakePaymentAccountFacade } from './fake.payment-account.facade';

export class BackToStripeScreenPageObject extends PageObject<BackToStripeScreen> {
  private constructor(view: RenderResult<BackToStripeScreen>) {
    super(view);
  }

  static async render({ paymentAccount = new FakePaymentAccountFacade() }: { paymentAccount?: PaymentAccountFacade } = {}) {
    const view = await render(BackToStripeScreen, {
      providers: [provideRouter([]), { provide: PaymentAccountFacade, useValue: paymentAccount }],
    });
    return new BackToStripeScreenPageObject(view);
  }

  queryAlert(): HTMLElement | null {
    return screen.queryByRole('alert');
  }

  queryLoader(): HTMLElement | null {
    return screen.queryByRole('status');
  }

  retry(): this {
    return this.press(screen.getByRole('button', { name: /réessayer/i }));
  }
}
