import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PaymentAccountFacade } from './payment-account.facade';

@Component({
  selector: 'mm-back-to-stripe-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
})
export class BackToStripeScreen {
  constructor() {
    inject(PaymentAccountFacade).continueOnStripe();
  }
}
