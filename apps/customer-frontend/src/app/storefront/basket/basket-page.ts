import { Alert } from '../../core/alert';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { form, FormField, maxLength, required, submit } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { BackToStorefrontHeader } from '../layout/back-to-storefront-header';
import { StorefrontFacade } from '../storefront.facade';
import { OrderingFacade } from '../ordering/ordering.facade';
import { BasketFacade } from './basket.facade';
import { BasketEmptied } from './basket-emptied';
import { BasketLineRow } from './basket-line-row';
import { CapWarning } from './cap-warning';
import { ORDER_CAP } from './order-cap';
import { PricedLine } from './priced-line';
import { formatHour } from '../storefront-view-model';

@Component({
  selector: 'app-basket-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert, BackToStorefrontHeader, BasketEmptied, BasketLineRow, CapWarning, FormField, RouterLink],
  template: `
    @if (storefront(); as storefront) {
      <app-back-to-storefront-header [name]="storefront.name" />
    }

    <div class="px-5 py-6 lg:px-8 lg:py-10">
      <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Votre panier</h1>
      @if (basket.lines().length) {
        @if (ordering.unsent()) {
          <app-alert class="mt-4">
            La commande n'a pas pu être envoyée. Vérifiez votre connexion, puis réessayez.
          </app-alert>
        }
        @if (basket.withdrawn()) {
          <app-alert class="mt-4">Un plat de votre panier n'est plus proposé : il a été retiré.</app-alert>
        }
        @if (aDishSoldOut()) {
          <app-alert class="mt-4">Un plat de votre panier vient d'être épuisé. Retirez-le pour commander.</app-alert>
        } @else if (ordering.refused() && !ordering.paused()) {
          <app-alert class="mt-4">{{ storefront()?.name }} ne peut pas prendre votre commande pour le moment.</app-alert>
        }
        <ul class="mt-6">
          @for (line of basket.lines(); track line.key()) {
            <li class="border-b-2 border-dashed border-line py-4">
              <app-basket-line-row
                [line]="line"
                [atTheCap]="raisingOverCap(line)"
                (changed)="basket.change($event)"
                (increaseRefused)="pressedOverCap.set(true)"
              />
            </li>
          }
        </ul>
        <p class="mt-6 flex items-baseline justify-between gap-4 text-2xl font-bold text-ink">
          <span>Total TTC</span>
          <span>{{ basket.total().label() }}</span>
        </p>
        @if (aLineAtTheCap()) {
          <app-cap-warning class="mt-2" [alerted]="pressedOverCap()" />
        }
        @if (storefront()?.vatExempt) {
          <p class="mt-2 text-sm text-ink-soft">TVA non applicable, art. 293 B du CGI.</p>
        }
        <form class="mt-6" novalidate (submit)="order($event)">
          <div class="mb-6">
            <label for="customer-name" class="block text-base font-semibold text-ink">
              Votre prénom <span class="font-normal text-ink-soft">(facultatif)</span>
            </label>
            <p id="customer-name-hint" class="mt-1 text-sm text-ink-soft">Pour que {{ storefront()?.name }} vous reconnaisse au stand.</p>
            <input
              id="customer-name"
              type="text"
              autocomplete="given-name"
              aria-describedby="customer-name-hint"
              class="mt-2 w-full rounded-xl border-2 border-line bg-white px-4 py-3 text-base text-ink"
              [formField]="checkout.customerName"
            />
          </div>
          <p id="withdrawal" class="mb-3 text-sm text-ink-soft">
            Plats périssables : pas de droit de rétractation (article L221-28 du code de la consommation).
          </p>
          <label class="flex items-start gap-3 text-base text-ink">
            <input
              type="checkbox"
              class="mt-1 size-5 shrink-0 accent-brand"
              [formField]="checkout.accepted"
              [attr.aria-invalid]="termsRefused()"
              [attr.aria-describedby]="termsRefused() ? 'withdrawal terms-refused' : 'withdrawal'"
            />
            <span>
              J'accepte les
              <a routerLink="/conditions-generales-de-vente" queryParamsHandling="preserve" class="font-semibold text-brand underline">conditions générales de vente</a>
              de {{ storefront()?.name }}.
            </span>
          </label>
          @if (termsRefused()) {
            <p id="terms-refused" class="mt-2 text-sm font-semibold text-brand">Acceptez les CGV pour commander.</p>
          }
          @if (ordering.paused()) {
            <p id="paused" class="mt-4 rounded-field border border-line bg-surface px-4 py-3 text-base text-ink">
              @if (resumesAt(); as time) {
                {{ storefront()?.name }} a mis les commandes en ligne en pause jusqu'à {{ time }}.
              } @else {
                {{ storefront()?.name }} a mis les commandes en ligne en pause pour le moment.
              }
              Gardez votre panier : vous pourrez commander à la reprise.
            </p>
          }
          <button
            type="submit"
            class="mt-4 w-full rounded-pill bg-brand px-5 py-3 text-lg font-bold text-white"
            [disabled]="ordering.paused() !== null"
            [attr.aria-describedby]="ordering.paused() ? 'paused' : null"
          >
            Commander et payer
          </button>
        </form>
      } @else {
        <app-basket-emptied class="mt-4 block" />
        <div class="mt-24 flex flex-col items-center gap-4 text-center">
          <i class="fa-solid fa-basket-shopping text-6xl text-muted" aria-hidden="true"></i>
          <p class="text-lg text-ink">Votre panier est vide.</p>
          <a routerLink="/" queryParamsHandling="preserve" class="btn-link-alt">Voir les plats</a>
        </div>
      }
    </div>
  `,
})
export class BasketPage {
  protected readonly storefront = inject(StorefrontFacade).published;
  protected readonly basket = inject(BasketFacade);
  protected readonly ordering = inject(OrderingFacade);
  protected readonly checkout = form(signal({ customerName: '', accepted: false }), (path) => {
    maxLength(path.customerName, 50);
    required(path.accepted);
  });
  protected readonly aDishSoldOut = computed(() => this.basket.lines().some((line) => line.soldOut));
  protected readonly aLineAtTheCap = computed(() => this.basket.lines().some((line) => this.raisingOverCap(line)));
  protected readonly pressedOverCap = linkedSignal({ source: this.aLineAtTheCap, computation: () => false });
  protected readonly resumesAt = computed(() => formatHour(this.ordering.paused()?.until) || null);
  protected readonly termsRefused = computed(() => this.checkout.accepted().touched() && this.checkout.accepted().invalid());

  protected raisingOverCap(line: PricedLine): boolean {
    return ORDER_CAP.refusesAdding(line.unitPrice, this.basket.total());
  }

  protected order(event: Event): void {
    event.preventDefault();
    void submit(this.checkout, async () => {
      if (!this.aDishSoldOut()) {
        this.ordering.checkOut(this.checkout.customerName().value());
      }
    });
  }
}
