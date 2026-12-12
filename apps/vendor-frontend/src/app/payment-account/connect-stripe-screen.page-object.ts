import { render, RenderResult, screen } from '@testing-library/angular';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { PageObject } from '../core/page-object';
import { ConnectStripeScreen } from './connect-stripe-screen';
import { PaymentAccountFacade } from './payment-account.facade';
import { FakePaymentAccountFacade } from './fake.payment-account.facade';
import { LegalIdentityFacade } from '../legal-identity/legal-identity.facade';
import { FakeLegalIdentityFacade } from '../legal-identity/fake.legal-identity.facade';
import { StorefrontFacade } from '../storefront/storefront.facade';
import { FakeStorefrontFacade } from '../storefront/fake.storefront.facade';

// Connecting the vendor's Stripe account: what we send Stripe, and on to Stripe's own page.
export class ConnectStripeScreenPageObject extends PageObject<ConnectStripeScreen> {
  private constructor(view: RenderResult<ConnectStripeScreen>) {
    super(view);
  }

  static async render({
    paymentAccount = new FakePaymentAccountFacade(),
    legalIdentity = new FakeLegalIdentityFacade(),
    storefront = new FakeStorefrontFacade(),
  }: { paymentAccount?: PaymentAccountFacade; legalIdentity?: LegalIdentityFacade; storefront?: StorefrontFacade } = {}) {
    const view = await render(ConnectStripeScreen, {
      providers: [
        provideRouter([]),
        { provide: PaymentAccountFacade, useValue: paymentAccount },
        { provide: LegalIdentityFacade, useValue: legalIdentity },
        { provide: StorefrontFacade, useValue: storefront },
      ],
    });
    return new ConnectStripeScreenPageObject(view);
  }

  queryMentionsLegalesLink(): HTMLElement | null {
    return screen.queryByRole('link', { name: /mentions légales/i });
  }

  leave(): void {
    this.view.fixture.destroy();
    TestBed.resetTestingModule();
  }

  queryLoader(): HTMLElement | null {
    return screen.queryByRole('status');
  }

  queryAlert(): HTMLElement | null {
    return screen.queryByRole('alert');
  }

  retry(): this {
    return this.press(screen.getByRole('button', { name: /réessayer/i }));
  }

  queryContinueOnStripe(): HTMLElement | null {
    return screen.queryByRole('button', { name: /continuer sur stripe/i });
  }

  continueOnStripe(): this {
    return this.press(screen.getByRole('button', { name: /continuer sur stripe/i }));
  }
}
