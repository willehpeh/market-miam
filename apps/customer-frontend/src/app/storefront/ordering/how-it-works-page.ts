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
            <strong class="text-ink">Vous choisissez vos plats et les ajoutez dans votre panier.</strong>
          </li>
          <li>
            <strong class="text-ink">Vous validez le paiement.</strong>
            Le bouton <em class="font-semibold not-italic text-ink">Commander et payer</em> vous conduit à la page de paiement sécurisée. En y validant
            le paiement, vous vous engagez à payer si le marchand accepte. Votre carte n'est pas encore débitée.
          </li>
          <li>
            <strong class="text-ink">{{ stall }} répond à votre commande.</strong>
            Le marchand a 15 minutes pour l'accepter, et au plus tard jusqu'à la fin du marché. La page de suivi ainsi qu'un mail vous informent de la réponse.
          </li>
          <li>
            <strong class="text-ink">Une fois acceptée, votre commande est confirmée.</strong>
            Votre carte est alors débitée et vous recevez le code secret pour le retrait de votre commande, par mail et sur la page de suivi.
          </li>
          <li>
            <strong class="text-ink">Vous retirez au stand.</strong>
            Montrez votre code à {{ stall }} pendant le marché.
          </li>
        </ol>

        <h2 class="pt-3 font-bold text-ink">Si votre commande n'est pas acceptée</h2>
        <p>Cela arrive dans trois cas : un plat n'est plus disponible, le marchand a fermé son stand, ou il n'a pas pu répondre à temps. Rien n'est débité, et un mail vous dit pourquoi.</p>

        <h2 class="pt-3 font-bold text-ink">Si vous changez d'avis</h2>
        <p>Tant que le marchand n'a pas accepté, vous pouvez annuler votre commande depuis la page de suivi : rien n'est débité.</p>

        <h2 class="pt-3 font-bold text-ink">Si vous ne retirez pas votre commande avant la fin du marché</h2>
        <p>Toute commande acceptée et non retirée reste due.</p>

        <p class="pt-3">
          Pour plus d'informations, consultez les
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
