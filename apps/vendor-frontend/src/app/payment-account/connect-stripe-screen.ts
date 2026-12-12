import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Card } from '../core/card';
import { PaymentAccountFacade } from './payment-account.facade';

@Component({
  selector: 'mm-connect-stripe-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card],
  template: `
    <mm-card back="/dashboard">
      <h1 class="text-xl leading-tight">Connecter Stripe</h1>
      @if (paymentAccount.connectionFailed()) {
        <p role="alert" class="mt-3 text-sm text-danger">La connexion à Stripe n’a pas abouti. Vérifiez votre connexion, puis réessayez.</p>
      }
      <button type="button" class="mt-6" (click)="paymentAccount.continueOnStripe()">
        {{ paymentAccount.connectionFailed() ? 'Réessayer' : 'Continuer sur Stripe' }}
      </button>
    </mm-card>
  `
})
export class ConnectStripeScreen {
  protected readonly paymentAccount = inject(PaymentAccountFacade);
}
