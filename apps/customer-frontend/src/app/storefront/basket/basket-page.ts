import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { form, FormField, required, submit } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { QuantityStepper } from '../../core/quantity-stepper';
import { BackToStorefrontHeader } from '../layout/back-to-storefront-header';
import { StorefrontFacade } from '../storefront.facade';
import { OrderingFacade } from '../ordering/ordering.facade';
import { BasketFacade } from './basket.facade';

@Component({
  selector: 'app-basket-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackToStorefrontHeader, FormField, QuantityStepper, RouterLink],
  template: `
    @if (storefront(); as storefront) {
      <app-back-to-storefront-header [name]="storefront.name" />
    }

    <div class="px-5 py-6 lg:px-8 lg:py-10">
      <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Votre panier</h1>
      @if (basket.lines().length) {
        @if (ordering.unsent()) {
          <p role="alert" class="mt-4 font-semibold text-brand">
            La commande n'a pas pu être envoyée. Vérifiez votre connexion, puis réessayez.
          </p>
        }
        @if (aDishSoldOut()) {
          <p role="alert" class="mt-4 font-semibold text-brand">Un plat de votre panier vient d'être épuisé. Retirez-le pour commander.</p>
        }
        <ul class="mt-6">
          @for (line of basket.lines(); track line.key()) {
            <li class="border-b-2 border-dashed border-line py-4">
              <div role="group" [attr.aria-label]="line.name" class="flex items-center justify-between gap-4">
                <div class="min-w-0 flex-1">
                  <p class="text-lg text-ink">{{ line.name }}</p>
                  <p class="text-sm text-ink-soft">{{ line.unitPrice.label() }} l'unité</p>
                </div>
                @if (line.soldOut) {
                  <div class="flex items-center gap-4">
                    <p class="font-semibold text-ink-soft">Épuisé</p>
                    <button type="button" class="quiet" (click)="basket.change(line.changedTo(0))">Retirer</button>
                  </div>
                } @else {
                  <app-quantity-stepper
                    [quantity]="line.quantity"
                    [labelShown]="false"
                    [fewest]="0"
                    (quantityChange)="basket.change(line.changedTo($event))"
                  />
                }
                <p class="w-20 shrink-0 text-right text-lg font-bold text-ink" [class.line-through]="line.soldOut">{{ line.price().label() }}</p>
              </div>
            </li>
          }
        </ul>
        <p class="mt-6 flex items-baseline justify-between gap-4 text-2xl font-bold text-ink">
          <span>Total TTC</span>
          <span>{{ basket.total().label() }}</span>
        </p>
        @if (storefront()?.vatExempt) {
          <p class="mt-2 text-sm text-ink-soft">TVA non applicable, art. 293 B du CGI.</p>
        }
        <form class="mt-6" novalidate (submit)="order($event)">
          <p id="withdrawal" class="mb-3 text-sm text-ink-soft">
            Plats périssables : pas de droit de rétractation (article L221-28 du code de la consommation).
          </p>
          <label class="flex items-start gap-3 text-base text-ink">
            <input
              type="checkbox"
              class="mt-1 size-5 shrink-0 accent-brand"
              [formField]="terms.accepted"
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
          <button type="submit" class="mt-4 w-full rounded-pill bg-brand px-5 py-3 text-lg font-bold text-white">Commander</button>
        </form>
      } @else {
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
  protected readonly terms = form(signal({ accepted: false }), (path) => {
    required(path.accepted);
  });
  protected readonly aDishSoldOut = computed(() => this.basket.lines().some((line) => line.soldOut));
  protected readonly termsRefused = computed(() => this.terms.accepted().touched() && this.terms.accepted().invalid());

  protected order(event: Event): void {
    event.preventDefault();
    void submit(this.terms, async () => {
      if (!this.aDishSoldOut()) {
        this.ordering.checkOut();
      }
    });
  }
}
