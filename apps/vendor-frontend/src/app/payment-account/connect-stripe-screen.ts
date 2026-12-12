import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Card } from '../core/card';
import { PaymentAccountFacade } from './payment-account.facade';
import { StripeUnreachable } from './stripe-unreachable';
import { LegalIdentityFacade } from '../legal-identity/legal-identity.facade';

@Component({
  selector: 'mm-connect-stripe-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Card, StripeUnreachable],
  template: `
    <mm-card back="/dashboard">
      <h1 class="text-xl leading-tight">Connecter Stripe</h1>
      @if (!stripeConnected()) {
        <p class="mt-3 text-sm text-ink-soft">Une erreur dans vos mentions légales ? Corrigez-la avant : ensuite, elle se corrige depuis Stripe. <a routerLink="/dashboard/legal-identity" class="font-bold text-brand">Mes mentions légales</a></p>
      }
      @if (paymentAccount.connectionFailed()) {
        <mm-stripe-unreachable />
      } @else if (!legalIdentityMissing()) {
        <button type="button" class="mt-6" (click)="paymentAccount.continueOnStripe()">Continuer sur Stripe</button>
      }
    </mm-card>
  `
})
export class ConnectStripeScreen {
  protected readonly paymentAccount = inject(PaymentAccountFacade);
  private readonly legalIdentity = inject(LegalIdentityFacade);
  protected readonly stripeConnected = computed(() => this.paymentAccount.registration() === 'confirmed');
  protected readonly legalIdentityMissing = computed(() => this.legalIdentity.identity() === null);

  constructor() {
    this.paymentAccount.load();
    this.legalIdentity.load();
  }
}
