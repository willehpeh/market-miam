import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BackToStorefrontHeader } from '../layout/back-to-storefront-header';
import { StorefrontFacade } from '../storefront.facade';

@Component({
  selector: 'app-how-it-works-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackToStorefrontHeader, RouterLink],
  template: `
    @if (storefront(); as storefront) {
      @let stall = storefront.name;
      <app-back-to-storefront-header [name]="stall" />
      <article class="max-w-2xl space-y-4 px-5 py-6 text-ink-soft lg:px-8 lg:py-10">
        <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Comment ça marche</h1>
        <p>Vous commandez en ligne, {{ stall }} prépare, vous retirez au stand avec un code.</p>

        <ol class="list-decimal space-y-3 pl-5 marker:font-bold marker:text-brand">
          <li>
            <strong class="text-ink">Vous choisissez vos plats.</strong>
            Ils vont dans votre panier, où vous pouvez encore les modifier.
          </li>
          <li>
            <strong class="text-ink">Vous validez le paiement.</strong>
            Le bouton <em class="font-semibold not-italic text-ink">Commander et payer</em> vous conduit à la page de paiement sécurisée. En y validant
            le paiement, vous vous engagez à payer si le stand accepte. Votre carte est réservée pour le montant, pas débitée.
          </li>
          <li>
            <strong class="text-ink">{{ stall }} répond à votre demande.</strong>
            Le stand a 15 minutes pour l'accepter ou la refuser. La page de suivi et un e-mail vous disent où elle en est. Tant que le stand
            n'a pas répondu, nous parlons de votre « demande » : c'est votre commande, en attente de son acceptation.
          </li>
          <li>
            <strong class="text-ink">Votre commande est acceptée.</strong>
            Votre carte est alors débitée et vous recevez votre code de retrait, par e-mail et sur la page de suivi.
          </li>
          <li>
            <strong class="text-ink">Vous retirez au stand.</strong>
            Montrez votre code à {{ stall }} pendant le marché.
          </li>
        </ol>

        <h2 class="pt-3 font-bold text-ink">Si le stand refuse, ou ne répond pas à temps</h2>
        <p>La réservation sur votre carte est annulée et rien n'est débité. Un e-mail vous prévient.</p>

        <h2 class="pt-3 font-bold text-ink">Si vous changez d'avis</h2>
        <p>Tant que le stand n'a pas accepté, vous pouvez annuler votre demande depuis la page de suivi : rien n'est débité.</p>

        <h2 class="pt-3 font-bold text-ink">Si vous ne venez pas retirer</h2>
        <p>Une commande acceptée et non retirée reste due : le paiement reste acquis à {{ stall }}.</p>

        <p class="pt-3">
          Le détail est dans les
          <a routerLink="/conditions-generales-de-vente" queryParamsHandling="preserve" class="font-semibold text-brand underline">conditions générales de vente</a>
          de {{ stall }}.
        </p>
      </article>
    }
  `,
})
export class HowItWorksPage {
  protected readonly storefront = inject(StorefrontFacade).published;
}
