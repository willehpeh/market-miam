import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Card } from '../core/card';
import { Spinner } from '../core/spinner';
import { PaymentAccountFacade } from './payment-account.facade';
import { StripeUnreachable } from './stripe-unreachable';
import { WhatGoesToStripe } from './what-goes-to-stripe';
import { LegalIdentityFacade } from '../legal-identity/legal-identity.facade';
import { StorefrontFacade } from '../storefront/storefront.facade';
import { AccountPrefill } from './account-prefill';
import { RegistrationId } from './registration-id';

@Component({
  selector: 'mm-connect-stripe-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Card, Spinner, StripeUnreachable, WhatGoesToStripe],
  template: `
    <mm-card back="/dashboard">
      <h1 class="text-xl leading-tight">Connecter Stripe</h1>
      @if (!accountOpened()) {
        @if (legalIdentityMissing()) {
          <p class="mt-3 text-sm text-ink-soft">Renseignez d’abord vos mentions légales. <a routerLink="/dashboard/legal-identity" class="font-bold text-brand">Mes mentions légales</a></p>
        } @else {
          <mm-what-goes-to-stripe />
        }
      }
      @if (paymentAccount.connectionFailed()) {
        <mm-stripe-unreachable (retry)="proceed()" />
      } @else if (paymentAccount.connecting()) {
        <div class="mx-auto grid h-32 place-items-center">
          <mm-spinner label="Connexion à Stripe…" [describedBy]="paymentAccount.takingLonger() ? 'taking-longer' : null" />
        </div>
        @if (paymentAccount.takingLonger()) {
          <p id="taking-longer" class="text-center text-sm text-ink-soft">Stripe met plus de temps que d’habitude. Gardez cette page ouverte.</p>
        }
      } @else if (accountOpened() || prefill()) {
        <button type="button" class="mt-6" (click)="proceed()">Continuer sur Stripe</button>
      }
    </mm-card>
  `
})
export class ConnectStripeScreen {
  protected readonly paymentAccount = inject(PaymentAccountFacade);
  private readonly legalIdentity = inject(LegalIdentityFacade);
  private readonly storefront = inject(StorefrontFacade);
  private readonly registrationId = new RegistrationId(crypto.randomUUID());
  protected readonly accountOpened = computed(() => this.paymentAccount.registration() === 'confirmed');
  protected readonly legalIdentityMissing = computed(() => this.legalIdentity.identity() === null);
  protected readonly prefill = computed(() => {
    const identity = this.legalIdentity.identity();
    const storefront = this.storefront.view();
    return identity && storefront ? new AccountPrefill(identity, storefront.name) : null;
  });

  constructor() {
    this.paymentAccount.resumeConnection();
    this.legalIdentity.load();
    this.storefront.load();
  }

  protected proceed(): void {
    const prefill = this.prefill();
    if (prefill && !this.accountOpened()) {
      this.paymentAccount.connect(prefill, this.registrationId);
    } else {
      this.paymentAccount.continueOnStripe();
    }
  }
}
