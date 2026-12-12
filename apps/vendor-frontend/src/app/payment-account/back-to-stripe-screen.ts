import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Card } from '../core/card';
import { Spinner } from '../core/spinner';
import { PaymentAccountFacade } from './payment-account.facade';

@Component({
  selector: 'mm-back-to-stripe-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, Spinner],
  template: `
    <mm-card back="/dashboard">
      <h1 class="text-xl leading-tight">Connecter Stripe</h1>
      @if (paymentAccount.connectionFailed()) {
        <p role="alert" class="mt-3 text-sm text-danger">La connexion à Stripe n’a pas abouti. Vérifiez votre connexion, puis réessayez.</p>
        <button type="button" class="mt-6" (click)="paymentAccount.continueOnStripe()">Réessayer</button>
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
