import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Spinner } from '../core/spinner';
import { PaymentAccountFacade } from './payment-account.facade';

@Component({
  selector: 'mm-back-to-stripe-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Spinner],
  template: `<mm-spinner label="Retour vers Stripe…" />`,
})
export class BackToStripeScreen {
  constructor() {
    inject(PaymentAccountFacade).continueOnStripe();
  }
}
