import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Now } from '../core/now';
import { ListedOrder } from './listed-order';
import { OrdersFacade } from './orders.facade';

@Component({
  selector: 'mm-order-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'article',
    class: 'flex flex-col gap-2 rounded-card border px-4 py-3',
    '[class]': "order().awaitsDismissal() ? 'border-dashed border-line-strong bg-surface-sunk' : 'border-line bg-surface'",
    '[class.border-l-4]': 'order().awaitsHandOver() || urgent()',
    '[class.border-l-warn]': 'order().awaitsPayment()',
    '[class.border-l-success]': 'order().isPaid()',
    '[class.border-l-danger]': 'urgent()',
  },
  template: `
    <div class="flex items-start justify-between gap-3">
      <div>
        <h3 class="text-xl leading-7 text-ink">
          @if (order().customerName(); as name) {
            <span class="block">{{ name }}</span>
          }
          n° {{ order().number() }}
        </h3>
        <p class="text-sm text-muted">
          @if (order().awaitsHandOver()) {
            @if (order().acceptedAt(); as acceptedAt) {
              acceptée à {{ acceptedAt }} ·
            }
            @if (order().isPaid()) {
              payée
            } @else {
              paiement en cours
            }
          } @else if (order().wasCollected()) {
            {{ order().wasCollectedWithoutCode() ? 'remise sans code' : 'remise' }}
            @if (order().collectedAt(); as collectedAt) {
              à {{ collectedAt }}
            }
          } @else {
            reçue à {{ order().receivedAt() }}
            @if (order().awaitsAnswer()) {
              ·
              @if (urgent()) {
                <strong class="text-danger">réponse avant {{ order().answerBy() }}</strong>
              } @else {
                réponse avant {{ order().answerBy() }}
              }
            }
          }
        </p>
      </div>
      <p class="text-xl leading-7 font-bold text-ink">{{ order().total().label() }}</p>
    </div>
    <ul>
      @for (line of order().lines(); track $index) {
        <li class="text-ink">{{ line.quantity }} × {{ line.name }}</li>
      }
    </ul>
    @if (order().isHeld()) {
      <div class="undo">
        <span>{{ order().holdsAnAccept() ? 'Acceptée' : 'Refusée' }}</span>
        <button type="button" class="quiet" (click)="orders.takeBack(order().orderId())">Annuler</button>
        <div class="drain running" aria-hidden="true"><span></span></div>
      </div>
    } @else if (order().awaitsDismissal()) {
      <p class="text-ink">
        @switch (order().state()) {
          @case ('cancelled') {
            Annulée par le client@if (order().cancelledAt(); as cancelledAt) { à {{ cancelledAt }}}. Rien n’est débité.
          }
          @case ('withdrawn') {
            Retirée : votre compte ne prend plus de paiements. Rien n’est débité.
          }
          @case ('captured-by-hand') {
            Encaissée depuis Stripe sans avoir été acceptée : remboursée.
          }
          @case ('released') {
            Paiement annulé. Rien n’est débité.
          }
          @case ('expired') {
            Sans réponse à {{ order().answerBy() }} : refusée. Rien n’est débité.
          }
        }
      </p>
      <button type="button" class="quiet self-end" (click)="orders.dismiss(order().orderId())">J’ai compris</button>
    } @else if (order().awaitsAnswer()) {
      @if (order().unsent()) {
        <p role="alert" class="text-sm text-danger">La réponse n’a pas pu être envoyée. Réessayez.</p>
      }
      <div class="grid grid-cols-[1fr_2fr] gap-2">
        <button type="button" class="quiet" (click)="orders.refuse(marketId(), order().orderId())">Refuser</button>
        <button type="button" (click)="orders.accept(marketId(), order().orderId())">Accepter</button>
      </div>
    } @else if (order().isPaid()) {
      @if (order().unsent()) {
        <p role="alert" class="text-sm text-danger">La remise n’a pas pu être enregistrée. Réessayez.</p>
      }
      <button type="button" class="quiet self-end" (click)="confirmation.showModal()">Remis sans code</button>
      <dialog
        #confirmation
        [attr.aria-labelledby]="handOverHeadingId()"
        class="mx-auto mt-auto mb-0 w-full max-w-xl rounded-t-3xl bg-surface backdrop:bg-ink/40 lg:my-auto lg:rounded-3xl"
      >
        <div class="flex flex-col gap-4 p-5 pb-8">
          <h2 [id]="handOverHeadingId()" class="text-2xl leading-8 text-ink">Remettre la n° {{ order().number() }} sans code ?</h2>
          <ul class="text-lg text-ink">
            @for (line of order().lines(); track $index) {
              <li>{{ line.quantity }} × {{ line.name }}</li>
            }
          </ul>
          <p class="text-ink-soft">Le client en est prévenu par email.</p>
          <div class="grid grid-cols-[1fr_2fr] gap-2">
            <button type="button" class="quiet" (click)="confirmation.close()">Annuler</button>
            <button type="button" (click)="orders.handOverWithoutCode(marketId(), order().orderId())">Remettre sans code</button>
          </div>
        </div>
      </dialog>
    }
  `,
})
export class OrderCard {
  protected readonly orders = inject(OrdersFacade);
  private readonly now = inject(Now);

  readonly marketId = input.required<string>();
  readonly order = input.required<ListedOrder>();

  protected readonly urgent = computed(() => this.order().isUrgentAt(this.now.time()()));
  protected readonly handOverHeadingId = computed(() => `hand-over-${this.order().orderId()}`);
}
