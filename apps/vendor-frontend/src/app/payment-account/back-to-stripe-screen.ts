import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Card } from '../core/card';
import { Spinner } from '../core/spinner';
import { PaymentAccountFacade } from './payment-account.facade';
import { StripeUnreachable } from './stripe-unreachable';

@Component({
  selector: 'mm-back-to-stripe-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, Spinner, StripeUnreachable],
  template: `
    <mm-card back="/dashboard">
      <h1 class="text-xl leading-tight">Connecter Stripe</h1>
      @if (paymentAccount.connectionFailed()) {
        <mm-stripe-unreachable (retry)="paymentAccount.continueOnStripe()" />
      } @else {
        <div class="mx-auto grid h-32 place-items-center">
          <mm-spinner label="Retour vers Stripe…" />
        </div>
      }
    </mm-card>
  `,
})
export class BackToStripeScreen {
  protected readonly paymentAccount = inject(PaymentAccountFacade);

  constructor() {
    this.paymentAccount.continueOnStripe();
  }
}
