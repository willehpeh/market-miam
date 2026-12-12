import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Card } from '../core/card';
import { Spinner } from '../core/spinner';
import { PaymentAccountFacade } from './payment-account.facade';
import { StripeUnreachable } from './stripe-unreachable';
import { LegalIdentityFacade } from '../legal-identity/legal-identity.facade';
import { StorefrontFacade } from '../storefront/storefront.facade';
import { AccountPrefill } from './account-prefill';
import { RegistrationId } from './registration-id';

@Component({
  selector: 'mm-connect-stripe-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Card, Spinner, StripeUnreachable],
  template: `
    <mm-card back="/dashboard">
      <h1 class="text-xl leading-tight">Connecter Stripe</h1>
      @if (!stripeConnected()) {
        @if (legalIdentityMissing()) {
          <p class="mt-3 text-sm text-ink-soft">Renseignez d’abord vos mentions légales. <a routerLink="/dashboard/legal-identity" class="font-bold text-brand">Mes mentions légales</a></p>
        } @else {
          <p class="mt-3 text-ink">Stripe encaisse les commandes de vos clients et vous les verse. Nous lui transmettons ce que vous nous avez déjà donné :</p>
          <ul class="mt-3 flex list-none flex-col gap-1.5 rounded-card bg-surface-sunk px-4 py-3 text-ink">
            <li class="flex items-center gap-2.5"><span aria-hidden="true" class="text-brand">✓</span>Raison sociale et SIRET</li>
            <li class="flex items-center gap-2.5"><span aria-hidden="true" class="text-brand">✓</span>E-mail et téléphone</li>
            <li class="flex items-center gap-2.5"><span aria-hidden="true" class="text-brand">✓</span>Nom de votre vitrine</li>
          </ul>
          <p class="mt-3 text-sm text-ink-soft">Stripe vous demandera le reste : votre adresse, votre IBAN, une pièce d’identité, votre date de naissance, et votre représentant légal pour une société.</p>
          <p class="mt-3 text-sm text-ink-soft">Une erreur dans vos mentions légales ? Corrigez-la avant : ensuite, elle se corrige depuis Stripe. <a routerLink="/dashboard/legal-identity" class="font-bold text-brand">Mes mentions légales</a></p>
        }
      }
      @if (paymentAccount.connectionFailed()) {
        <mm-stripe-unreachable (retry)="retry()" />
      } @else if (paymentAccount.connecting()) {
        <div class="mx-auto grid h-32 place-items-center">
          <mm-spinner label="Connexion à Stripe…" />
        </div>
      } @else if (stripeConnected()) {
        <button type="button" class="mt-6" (click)="paymentAccount.continueOnStripe()">Continuer sur Stripe</button>
      } @else if (prefill(); as prefill) {
        <button type="button" class="mt-6" (click)="paymentAccount.connect(prefill, registrationId)">Continuer sur Stripe</button>
      }
    </mm-card>
  `
})
export class ConnectStripeScreen {
  protected readonly paymentAccount = inject(PaymentAccountFacade);
  private readonly legalIdentity = inject(LegalIdentityFacade);
  private readonly storefront = inject(StorefrontFacade);
  protected readonly registrationId = new RegistrationId(crypto.randomUUID());
  protected readonly stripeConnected = computed(() => this.paymentAccount.registration() === 'confirmed');
  protected readonly legalIdentityMissing = computed(() => this.legalIdentity.identity() === null);
  protected readonly prefill = computed(() => {
    const identity = this.legalIdentity.identity();
    const storefront = this.storefront.view();
    return identity && storefront ? new AccountPrefill(identity, storefront.name) : null;
  });

  constructor() {
    this.paymentAccount.load();
    this.legalIdentity.load();
    this.storefront.load();
  }

  protected retry(): void {
    const prefill = this.prefill();
    if (prefill && !this.stripeConnected()) {
      this.paymentAccount.connect(prefill, this.registrationId);
    } else {
      this.paymentAccount.continueOnStripe();
    }
  }
}
