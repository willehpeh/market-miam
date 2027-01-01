import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Alert } from '../../core/alert';
import { Euros } from '../../core/euros';
import { BackToStorefrontHeader } from '../layout/back-to-storefront-header';
import { StorefrontFacade } from '../storefront.facade';
import { BasketFacade } from '../basket/basket.facade';
import { answerDue, Cancellation, codeInPairs, contentsOf, ranOutOf } from './order';
import { frameOf, isPaidFor, leadsBackToTheStorefront, stepsOf } from './order-frame';
import { OrderOutcome } from './order-outcome';
import { OrderSteps } from './order-steps';
import { OrderFacade } from './order.facade';

@Component({
  selector: 'app-order-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert, BackToStorefrontHeader, OrderOutcome, OrderSteps, RouterLink],
  template: `
    @if (storefront(); as storefront) {
      @let vendor = storefront.name;
      <app-back-to-storefront-header [name]="vendor" />
      <div class="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-5 lg:py-10">
        @if (cancelTooLate()) {
          <app-alert>Trop tard pour annuler : votre commande a déjà reçu une réponse.</app-alert>
        }
        @if (cancelNotSent()) {
          <app-alert>L'annulation n'est pas partie. Vérifiez votre connexion, puis réessayez.</app-alert>
        }
        @if (steps(); as steps) {
          <app-order-steps [statuses]="steps" />
        }
        @switch (frame()) {
          @case ('sending') {
            <section class="flex flex-col gap-2 rounded-card bg-surface px-5 py-6 text-center shadow-soft">
              <h1 class="text-2xl font-bold tracking-tight text-ink lg:text-3xl">Commande en route</h1>
              <p class="text-base text-ink">Votre commande part chez {{ vendor }}.</p>
              <p class="text-sm text-ink-soft">Cette page se met à jour toute seule.</p>
            </section>
          }
          @case ('waiting') {
            <section class="flex flex-col items-center gap-2 rounded-card bg-surface px-5 py-6 text-center shadow-soft">
              <h1 class="text-2xl font-bold tracking-tight text-ink lg:text-3xl">En attente de {{ vendor }}</h1>
              @if (answerDue(); as due) {
                <p role="timer" aria-describedby="card-held" class="flex flex-col items-center gap-1 text-base text-ink">
                  <span class="grid size-24 place-items-center rounded-full border-4 border-brand">
                    <span class="leading-none"><b class="block text-3xl">{{ due.minutes }}</b><span class="text-xs text-ink-soft">min</span></span>
                  </span>
                  <span>Réponse avant {{ due.by }}</span>
                </p>
              }
              <p id="card-held" class="text-sm text-ink-soft">Votre carte est réservée, pas débitée : vous ne payez que si {{ vendor }} accepte.</p>
              <a routerLink="/comment-ca-marche" queryParamsHandling="preserve" class="text-sm font-semibold text-brand underline">Comment ça marche</a>
            </section>
          }
          @case ('accepted') {
            <section class="flex flex-col gap-2 rounded-card bg-surface px-5 py-6 text-center shadow-soft">
              <h1 class="text-2xl font-bold tracking-tight text-ink lg:text-3xl">Commande acceptée</h1>
              <p class="text-base text-ink">Paiement en cours…</p>
            </section>
          }
          @case ('code') {
            <section class="flex flex-col gap-2 rounded-card bg-surface px-5 py-6 text-center shadow-soft">
              <h1 class="text-xs font-bold uppercase tracking-widest text-brand">Votre code de retrait</h1>
              <p class="py-1 font-display text-6xl font-bold tracking-wider text-ink tabular-nums" [attr.aria-describedby]="marketDay() ? 'collect-at' : null">{{ code() }}</p>
              <p class="text-base text-ink">Montrez ce code au stand de {{ vendor }}.</p>
              @if (marketDay(); as day) {
                <p id="collect-at" class="text-sm text-ink-soft">
                  <span class="block">{{ day.place }}</span>
                  <span class="block font-semibold text-ink">Jusqu'à {{ day.closesAt }}</span>
                </p>
              }
            </section>
          }
          @case ('handed-over') {
            <app-order-outcome tone="good" heading="Commande remise">
              <p class="text-base text-ink">Bon appétit !</p>
            </app-order-outcome>
          }
          @case ('not-collected') {
            <app-order-outcome tone="sorry" heading="Commande non retirée" [money]="'Le paiement reste acquis à ' + vendor + '.'">
              @if (code(); as code) {
                <p class="text-base text-ink">Le marché est terminé. Si {{ vendor }} est encore là, montrez ce code.</p>
                <p class="font-display text-4xl font-bold tracking-wider text-ink tabular-nums">{{ code }}</p>
              } @else {
                <p class="text-base text-ink">Le marché est terminé.</p>
              }
            </app-order-outcome>
          }
          @case ('cancelled-by-you') {
            <app-order-outcome tone="neutral" heading="Commande annulée" money="Rien n'a été débité.">
              <p class="text-base text-ink">Vous avez annulé votre commande.</p>
            </app-order-outcome>
          }
          @case ('not-taken') {
            <app-order-outcome tone="sorry" heading="Commande refusée" money="Rien n'a été débité.">
              <p class="text-base text-ink">{{ vendor }} n'a pas pu accepter votre commande.</p>
            </app-order-outcome>
          }
          @case ('payment-refused') {
            <app-order-outcome tone="sorry" heading="Paiement refusé" money="Rien n'a été débité.">
              <p class="text-base text-ink">Votre commande est annulée.</p>
            </app-order-outcome>
          }
          @case ('ran-out') {
            <app-order-outcome tone="sorry" heading="Commande refusée" money="Rien n'a été débité.">
              <p class="text-base text-ink">{{ vendor }} n'a plus de <strong>{{ ranOut() }}</strong>. Vous pouvez commander sans.</p>
            </app-order-outcome>
          }
          @case ('sold-out') {
            <app-order-outcome tone="sorry" heading="Commande non envoyée" money="Rien n'a été débité.">
              <p class="text-base text-ink">Un plat de votre panier vient d'être épuisé. Vous pouvez commander sans lui.</p>
            </app-order-outcome>
          }
          @case ('ordering-closed') {
            <app-order-outcome tone="sorry" heading="Commande non envoyée" money="Rien n'a été débité.">
              <p class="text-base text-ink">{{ vendor }} ne prend plus de commandes pour l'instant.</p>
            </app-order-outcome>
          }
          @case ('refunded') {
            <app-order-outcome tone="neutral" heading="Commande remboursée" money="Le remboursement peut mettre quelques jours à apparaître.">
              <p class="text-base text-ink">{{ vendor }} vous a remboursé sur votre carte.</p>
            </app-order-outcome>
          }
          @case ('disputed') {
            <app-order-outcome tone="neutral" heading="Paiement contesté" money="Votre banque vous tient informé de la suite.">
              <p class="text-base text-ink">Vous avez contesté ce paiement auprès de votre banque.</p>
            </app-order-outcome>
          }
          @case ('not-found') {
            <app-order-outcome tone="neutral" heading="Commande introuvable">
              <p class="text-base text-ink">Ce lien ne mène à aucune commande.</p>
            </app-order-outcome>
          }
        }
        @if (contents(); as contents) {
          <section class="rounded-card bg-surface px-5 py-2 shadow-soft">
            <ul aria-label="Votre commande">
              @for (line of contents.lines; track $index) {
                <li class="flex items-baseline gap-3 border-b border-line py-3 text-base">
                  <span class="w-8 shrink-0 text-ink-soft">{{ line.quantity }} ×</span>
                  <span class="min-w-0 flex-1 text-ink">{{ line.name }}@if (line.variant) { · {{ line.variant }}}</span>
                  <span class="shrink-0 text-ink">{{ euros(line.total) }}</span>
                </li>
              }
            </ul>
            <p class="flex justify-between py-3 text-lg font-bold text-ink">
              <span>{{ paidFor() ? 'Payé' : 'Total TTC' }}</span>
              <span>{{ euros(contents.total) }}</span>
            </p>
          </section>
        }
        @if (frame() === 'waiting') {
          @if (confirmingTheCancel()) {
            <div class="flex flex-col gap-2">
              <button type="button" class="bg-danger py-3 text-base hover:bg-danger" [disabled]="cancelSending()" (click)="cancel()">Oui, annuler</button>
              <button type="button" class="quiet" (click)="confirmingTheCancel.set(false)">Garder ma commande</button>
            </div>
          } @else {
            <button type="button" class="self-center rounded-none bg-transparent p-2 text-base font-normal text-ink-soft underline shadow-none hover:bg-transparent active:bg-transparent" (click)="confirmingTheCancel.set(true)">Annuler la commande</button>
          }
        }
        @if (leadsBack()) {
          <a routerLink="/" queryParamsHandling="preserve" class="btn-link-alt self-start">Retour à la vitrine</a>
        }
      </div>
    }
  `,
})
export class OrderPage implements OnInit, OnDestroy {
  readonly marketId = input.required<string>();
  readonly date = input.required<string>();
  readonly orderId = input.required<string>();
  protected readonly storefront = inject(StorefrontFacade).published;
  private readonly order = inject(OrderFacade);
  protected readonly frame = computed(() => frameOf(this.order.followed()));
  protected readonly steps = computed(() => stepsOf(this.frame()));
  protected readonly answerDue = computed(() => answerDue(this.order.followed()));
  protected readonly marketDay = computed(() =>
    this.storefront()?.upcomingMarkets.find((market) => market.marketId === this.marketId() && market.date === this.date()),
  );
  protected readonly code = computed(() => codeInPairs(this.order.followed()));
  protected readonly ranOut = computed(() => ranOutOf(this.order.followed()));
  protected readonly contents = computed(() => contentsOf(this.order.followed()));
  protected readonly leadsBack = computed(() => leadsBackToTheStorefront(this.frame()));
  protected readonly paidFor = computed(() => isPaidFor(this.frame()));
  protected readonly confirmingTheCancel = linkedSignal<Cancellation, boolean>({
    source: this.order.cancellation,
    computation: (cancellation, previous) => cancellation === 'sending' && (previous?.value ?? false),
  });
  protected readonly cancelSending = computed(() => this.order.cancellation() === 'sending');
  protected readonly cancelTooLate = computed(() => this.order.cancellation() === 'too-late');
  protected readonly cancelNotSent = computed(() => this.order.cancellation() === 'not-sent');

  constructor() {
    inject(BasketFacade).ordered();
  }

  ngOnInit(): void {
    this.order.follow({ marketId: this.marketId(), date: this.date(), orderId: this.orderId() });
  }

  ngOnDestroy(): void {
    this.order.leave();
  }

  protected cancel(): void {
    this.order.cancel();
  }

  protected euros(cents: number): string {
    return Euros.ofCents(cents).label();
  }
}
