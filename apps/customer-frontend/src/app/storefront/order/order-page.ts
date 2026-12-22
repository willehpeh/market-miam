import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Alert } from '../../core/alert';
import { Euros } from '../../core/euros';
import { BackToStorefrontHeader } from '../layout/back-to-storefront-header';
import { StorefrontFacade } from '../storefront.facade';
import { BasketFacade } from '../basket/basket.facade';
import { answerDue, Cancellation, codeInPairs, contentsOf } from './order';
import { frameOf, isPaidFor, leadsBackToTheStorefront, stepsOf } from './order-frame';
import { OrderSteps } from './order-steps';
import { OrderFacade } from './order.facade';

@Component({
  selector: 'app-order-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert, BackToStorefrontHeader, OrderSteps, RouterLink],
  template: `
    @if (storefront(); as storefront) {
      @let vendor = storefront.name;
      <app-back-to-storefront-header [name]="vendor" />
      <div class="flex flex-col gap-4 px-5 py-6 lg:px-8 lg:py-10">
        @if (cancelTooLate()) {
          <app-alert>Trop tard pour annuler : votre commande a changé entre-temps.</app-alert>
        }
        @if (cancelNotSent()) {
          <app-alert>L'annulation n'est pas partie. Vérifiez votre connexion, puis réessayez.</app-alert>
        }
        @if (steps(); as steps) {
          <app-order-steps [statuses]="steps" />
        }
        @switch (frame()) {
          @case ('sending') {
            <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Commande en route</h1>
            <p class="text-lg text-ink">Votre commande part chez {{ vendor }}.</p>
            <p class="text-base text-ink-soft">Cette page se met à jour toute seule.</p>
          }
          @case ('waiting') {
            <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">En attente de {{ vendor }}</h1>
            @if (answerDue(); as due) {
              <p role="timer" aria-describedby="card-held" class="text-lg text-ink">Réponse avant {{ due.by }} · encore {{ due.minutes }} min</p>
            }
            <p id="card-held" class="text-base text-ink-soft">Votre carte est réservée, pas débitée : vous ne payez que si {{ vendor }} accepte.</p>
          }
          @case ('accepted') {
            <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Commande acceptée</h1>
            <p class="text-lg text-ink">Le paiement passe, votre code arrive.</p>
          }
          @case ('code') {
            <h1 class="text-sm font-semibold uppercase tracking-widest text-ink-soft">Votre code</h1>
            <p class="rounded-2xl border-2 border-ink bg-surface py-5 text-center text-6xl font-bold tracking-widest text-ink" [attr.aria-describedby]="marketDay() ? 'collect-at' : null">{{ code() }}</p>
            @if (marketDay(); as day) {
              <p id="collect-at" class="text-base text-ink-soft">{{ day.place }} · jusqu'à {{ day.closesAt }}</p>
            }
            <p class="text-lg text-ink">Montrez ce code au stand de {{ vendor }} pour retirer votre commande.</p>
          }
          @case ('handed-over') {
            <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Commande remise</h1>
            <p class="text-lg text-ink">Bon appétit !</p>
          }
          @case ('not-collected') {
            <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Commande non retirée</h1>
            @if (code(); as code) {
              <p class="text-lg text-ink">Le marché est terminé. Si {{ vendor }} est encore là, montrez ce code.</p>
              <p class="rounded-2xl border-2 border-ink bg-surface py-4 text-center text-4xl font-bold tracking-widest text-ink">{{ code }}</p>
            } @else {
              <p class="text-lg text-ink">Le marché est terminé.</p>
            }
            <p class="text-base text-ink-soft">Le paiement reste acquis à {{ vendor }}.</p>
          }
          @case ('cancelled-by-you') {
            <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Commande annulée</h1>
            <p class="text-lg text-ink">Vous avez annulé votre commande.</p>
            <p class="text-base text-ink-soft">Rien n'a été débité.</p>
          }
          @case ('not-taken') {
            <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Commande annulée</h1>
            <p class="text-lg text-ink">{{ vendor }} n'a pas pu prendre votre commande.</p>
            <p class="text-base text-ink-soft">Rien n'a été débité.</p>
          }
          @case ('sold-out') {
            <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Commande annulée</h1>
            <p class="text-lg text-ink">Un plat de votre commande vient d'être épuisé.</p>
            <p class="text-base text-ink-soft">Rien n'a été débité. Vous pouvez commander sans lui.</p>
          }
          @case ('ordering-closed') {
            <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Commande annulée</h1>
            <p class="text-lg text-ink">{{ vendor }} ne prend plus de commandes pour l'instant.</p>
            <p class="text-base text-ink-soft">Rien n'a été débité.</p>
          }
          @case ('refunded') {
            <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Commande remboursée</h1>
            <p class="text-lg text-ink">{{ vendor }} vous a remboursé sur votre carte.</p>
            <p class="text-base text-ink-soft">Le remboursement peut mettre quelques jours à apparaître sur votre compte.</p>
          }
          @case ('disputed') {
            <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Paiement contesté</h1>
            <p class="text-lg text-ink">Vous avez contesté ce paiement auprès de votre banque.</p>
            <p class="text-base text-ink-soft">Votre banque vous tient informé de la suite.</p>
          }
          @case ('not-found') {
            <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Commande introuvable</h1>
            <p class="text-lg text-ink">Ce lien ne mène à aucune commande.</p>
          }
        }
        @if (contents(); as contents) {
          <section class="rounded-xl border-2 border-ink bg-surface px-4 pb-3">
            <ul aria-label="Votre commande">
              @for (line of contents.lines; track $index) {
                <li class="flex items-baseline gap-3 border-b-2 border-dashed border-line py-3">
                  <span class="w-8 shrink-0 text-ink-soft">{{ line.quantity }} ×</span>
                  <span class="min-w-0 flex-1 text-ink">{{ line.name }}@if (line.variant) { · {{ line.variant }}}</span>
                  <span class="shrink-0 text-ink">{{ euros(line.total) }}</span>
                </li>
              }
            </ul>
            <p class="flex justify-between pt-3 text-xl font-bold text-ink">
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
