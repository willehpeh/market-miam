import { Alert } from '../../core/alert';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { form, FormField, maxLength, required, submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { BottomSheet } from '../../core/bottom-sheet';
import { SheetActions } from '../../core/sheet-actions';
import { StorefrontFacade } from '../storefront.facade';
import { HowOrderingWorks } from '../ordering/how-ordering-works';
import { OrderingFacade } from '../ordering/ordering.facade';
import { BasketFacade } from './basket.facade';
import { BasketLine } from './basket-line';
import { BasketLineRow } from './basket-line-row';
import { CapWarning } from './cap-warning';
import { ORDER_CAP } from './order-cap';
import { PricedLine } from './priced-line';

@Component({
  selector: 'app-basket-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert, BottomSheet, SheetActions, HowOrderingWorks, BasketLineRow, CapWarning, FormField, RouterLink],
  template: `
    <app-bottom-sheet labelledBy="basket-title" (closed)="leave()">
      <ng-template>
    <div class="px-5 pt-5 pb-6">
      <h2 id="basket-title" class="text-2xl font-bold tracking-tight text-ink">Votre panier</h2>
      @if (basket.lines().length) {
        @switch (ordering.unsentBecause()) {
          @case ('no-answer') {
            <app-alert class="mt-4">Votre commande n'a pas pu être envoyée. Vérifiez votre connexion, puis réessayez.</app-alert>
          }
          @case ('payments-unavailable') {
            <app-alert class="mt-4">
              Le paiement est momentanément indisponible. Votre commande n'a pas été envoyée : réessayez dans un instant.
            </app-alert>
          }
          @case ('server-fault') {
            <app-alert class="mt-4">
              Un problème est survenu de notre côté. Votre commande n'a pas été envoyée : réessayez dans quelques minutes.
            </app-alert>
          }
        }
        @if (basket.withdrawn()) {
          <app-alert class="mt-4">Un plat de votre panier n'est plus proposé : il a été retiré.</app-alert>
        }
        @if (aDishSoldOut()) {
          <app-alert class="mt-4">Un plat de votre panier vient d'être épuisé. Retirez-le pour commander.</app-alert>
        } @else if (ordering.refused() && !ordering.paused()) {
          <app-alert class="mt-4">{{ storefront()?.name }} ne peut pas prendre votre commande pour le moment.</app-alert>
        }
        <ul class="mt-3">
          @for (line of basket.lines(); track line.key()) {
            <li class="border-b border-line py-3">
              <app-basket-line-row
                [line]="line"
                [atTheCap]="raisingOverCap(line)"
                (changed)="change($event)"
                (increaseRefused)="pressedOverCap.set(true)"
              />
            </li>
          }
        </ul>
        <p class="mt-3 flex items-baseline justify-between gap-4 text-lg font-bold text-ink">
          <span>Total TTC</span>
          <span>{{ basket.total().label() }}</span>
        </p>
        @if (aLineAtTheCap()) {
          <app-cap-warning class="mt-2" [alerted]="pressedOverCap()" />
        }
        @if (storefront()?.vatExempt) {
          <p class="mt-2 text-sm text-ink-soft">TVA non applicable, art. 293 B du CGI.</p>
        }
        <form id="basket-order" class="mt-5" novalidate (submit)="order($event, terms)">
          <div class="mb-5">
            <label for="customer-name" class="block text-base font-semibold text-ink">
              Votre prénom <span class="font-normal text-ink-soft">(facultatif)</span>
            </label>
            <p id="customer-name-hint" class="mt-1 text-sm text-ink-soft">
              Pour que {{ storefront()?.name }} vous reconnaisse au stand. Ce que deviennent vos données :
              <a routerLink="/confidentialite" queryParamsHandling="preserve" class="font-semibold text-brand underline">politique de confidentialité</a>.
            </p>
            <input
              id="customer-name"
              type="text"
              autocomplete="given-name"
              aria-describedby="customer-name-hint"
              class="mt-2 w-full rounded-xl border-2 border-line bg-white px-4 py-3 text-base text-ink"
              [formField]="checkout.customerName"
              (input)="basket.nameCustomer(checkout.customerName().value())"
            />
          </div>
          <p id="withdrawal" class="mb-3 text-sm text-ink-soft">
            Plats périssables : pas de droit de rétractation (article L221-28 du code de la consommation).
          </p>
          <label class="flex items-start gap-3 text-base text-ink">
            <input
              #terms
              type="checkbox"
              class="mt-1 size-5 shrink-0 scroll-mb-28 accent-brand"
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
          <app-how-ordering-works class="mt-5" [stall]="storefront()?.name ?? ''" />
        </form>
      }
    </div>
      </ng-template>
      <ng-template appSheetActions>
        @if (ordering.paused(); as pause) {
          <div id="paused" class="mb-3 flex items-start gap-3 rounded-field border-2 border-warn bg-warn-soft px-4 py-3 text-ink">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true" class="shrink-0 text-warn">
              <path d="M9 5v14M15 5v14" />
            </svg>
            <div>
              @if (pause.lastsToTheClose) {
                <p class="text-base font-bold">Fin des commandes en ligne</p>
                <p class="mt-1 text-sm">{{ storefront()?.name }} est au marché jusqu’à {{ pause.resumesAt }}.</p>
              } @else {
                <p class="text-base font-bold">
                  @if (pause.resumesAt; as time) {
                    Commandes en pause jusqu’à {{ time }}
                  } @else {
                    Commandes en pause
                  }
                </p>
                <p class="mt-1 text-sm">Gardez votre panier : vous pourrez commander à la reprise.</p>
              }
            </div>
          </div>
        }
        <button
          type="submit"
          form="basket-order"
          class="flex w-full items-center justify-between gap-3 rounded-pill bg-brand px-5 py-3 text-lg font-bold text-white"
          [disabled]="ordering.paused() !== null"
          [attr.aria-describedby]="ordering.paused() ? 'paused' : 'how-ordering-works'"
        >
          <span>Commander et payer</span>
          <span>{{ basket.total().label() }}</span>
        </button>
      </ng-template>
    </app-bottom-sheet>
  `,
})
export class BasketSheet {
  protected readonly storefront = inject(StorefrontFacade).published;
  protected readonly basket = inject(BasketFacade);
  protected readonly ordering = inject(OrderingFacade);
  protected readonly checkout = form(signal({ customerName: this.basket.customerName(), accepted: false }), (path) => {
    maxLength(path.customerName, 50);
    required(path.accepted);
  });
  protected readonly aDishSoldOut = computed(() => this.basket.lines().some((line) => line.soldOut));
  protected readonly aLineAtTheCap = computed(() => this.basket.lines().some((line) => this.raisingOverCap(line)));
  protected readonly pressedOverCap = linkedSignal({ source: this.aLineAtTheCap, computation: () => false });
  protected readonly termsRefused = computed(() => this.checkout.accepted().touched() && this.checkout.accepted().invalid());

  private readonly sheet = viewChild.required(BottomSheet);
  private readonly router = inject(Router);

  constructor() {
    afterNextRender(() => (this.basket.lines().length ? this.sheet().open() : this.leave()));
  }

  protected change(line: BasketLine): void {
    this.basket.change(line);
    if (!this.basket.lines().length) {
      this.sheet().close();
    }
  }

  protected leave(): void {
    void this.router.navigate(['/'], { queryParamsHandling: 'preserve' });
  }

  protected raisingOverCap(line: PricedLine): boolean {
    return ORDER_CAP.refusesAdding(line.unitPrice, this.basket.total());
  }

  protected order(event: Event, terms: HTMLInputElement): void {
    event.preventDefault();
    if (this.checkout.accepted().invalid()) {
      terms.focus();
    }
    void submit(this.checkout, async () => {
      if (!this.aDishSoldOut()) {
        this.ordering.checkOut(this.checkout.customerName().value());
      }
    });
  }
}
