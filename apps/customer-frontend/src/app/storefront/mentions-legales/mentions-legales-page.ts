import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NotFound } from '../../core/not-found';
import { BackToStorefrontHeader } from '../layout/back-to-storefront-header';
import { StorefrontFacade } from '../storefront.facade';

// Market Miam hosts the vendor's page, and Render hosts Market Miam (ADR 0054): the same
// two the marketing site's mentions légales name.
const MARKET_MIAM = {
  nom: 'Market Miam — William Alexander, entrepreneur individuel',
  adresse: '95 avenue de Verdun, 93230 Romainville, France',
  email: 'contact@marketmiam.fr',
};
const RENDER = {
  nom: 'Render Services, Inc.',
  adresse: '525 Brannan Street, Suite 300, San Francisco, CA 94107, États-Unis',
  telephone: '+1 415 319 8186',
};

// The éditeur block (LCEN art. 6-III-1 and 19).
@Component({
  selector: 'app-mentions-legales-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackToStorefrontHeader, NotFound, RouterLink],
  template: `
    @if (storefront(); as storefront) {
      @if (storefront.editeur; as editeur) {
        <app-back-to-storefront-header [name]="storefront.name" />

        <div class="legal max-w-2xl space-y-3 px-5 py-6 text-ink-soft lg:px-8 lg:py-10">
          <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Mentions légales</h1>

          <h2>Éditeur</h2>
          <p>
            @if (editeur.company; as company) {
              {{ editeur.legalName }}, {{ company.legalForm }} au capital de {{ company.shareCapital }}<br />
              RCS {{ company.registryCity }} {{ company.siren }}<br />
            } @else {
              {{ editeur.legalName }}<br />
            }
            {{ editeur.address }}<br />
            SIRET {{ editeur.siret }}<br />
            @if (editeur.vatNumber) {
              N° de TVA intracommunautaire : {{ editeur.vatNumber }}<br />
            } @else {
              TVA non applicable, art. 293 B du CGI<br />
            }
            Contact : <a [href]="'mailto:' + editeur.contactEmail">{{ editeur.contactEmail }}</a> ·
            <a [href]="'tel:' + editeur.phone">{{ editeur.phone }}</a>
          </p>
          <p>Directeur de la publication : {{ editeur.publicationDirector }}</p>
          @if (editeur.mediator; as mediator) {
            <p>
              Médiateur de la consommation : {{ mediator.name }} ·
              <a [href]="mediator.url" target="_blank" rel="noopener">{{ mediator.url }}</a>
            </p>
          }

          <h2>Hébergeur</h2>
          <p>
            {{ marketMiam.nom }}<br />
            {{ marketMiam.adresse }}<br />
            <a [href]="'mailto:' + marketMiam.email">{{ marketMiam.email }}</a>
          </p>
          <p>
            Market Miam est lui-même hébergé par {{ render.nom }}, {{ render.adresse }},
            {{ render.telephone }}.
          </p>

          <h2>Confidentialité</h2>
          <p>
            Ce que deviennent vos données quand vous consultez cette vitrine ou y commandez :
            <a routerLink="/confidentialite" queryParamsHandling="preserve">politique de confidentialité</a>.
          </p>
        </div>

      } @else {
        <app-not-found>Page introuvable</app-not-found>
      }
    }
  `,
  styles: `
    .legal h2 { margin-top: 1.5rem; font-weight: 700; color: var(--color-ink); }
    .legal a { color: var(--color-brand); }
  `,
})
export class MentionsLegalesPage {
  protected readonly storefront = inject(StorefrontFacade).published;
  protected readonly marketMiam = MARKET_MIAM;
  protected readonly render = RENDER;

}
