import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Spinner } from '../core/spinner';
import { PaymentAccountFacade } from './payment-account.facade';

@Component({
  selector: 'mm-back-to-stripe-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Spinner],
  template: `
    @if (paymentAccount.connectionFailed()) {
      <p role="alert" class="text-sm text-danger">La connexion à Stripe n’a pas abouti. Vérifiez votre connexion, puis réessayez.</p>
      <button type="button" class="mt-6" (click)="paymentAccount.continueOnStripe()">Réessayer</button>
    } @else {
      <mm-spinner label="Retour vers Stripe…" />
    }
  `,
})
export class BackToStripeScreen {
  protected readonly paymentAccount = inject(PaymentAccountFacade);

  constructor() {
    this.paymentAccount.continueOnStripe();
  }
}
