import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Card } from '../core/card';
import { PaymentAccountFacade } from './payment-account.facade';
import { StripeUnreachable } from './stripe-unreachable';

@Component({
  selector: 'mm-connect-stripe-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Card, StripeUnreachable],
  template: `
    <mm-card back="/dashboard">
      <h1 class="text-xl leading-tight">Connecter Stripe</h1>
      @if (paymentAccount.registration() !== 'confirmed') {
        <p class="mt-3 text-sm text-ink-soft">Une erreur dans vos mentions légales ? Corrigez-la avant : ensuite, elle se corrige depuis Stripe. <a routerLink="/dashboard/legal-identity" class="font-bold text-brand">Mes mentions légales</a></p>
      }
      @if (paymentAccount.connectionFailed()) {
        <mm-stripe-unreachable />
      } @else {
        <button type="button" class="mt-6" (click)="paymentAccount.continueOnStripe()">Continuer sur Stripe</button>
      }
    </mm-card>
  `
})
export class ConnectStripeScreen {
  protected readonly paymentAccount = inject(PaymentAccountFacade);

  constructor() {
    this.paymentAccount.load();
  }
}
