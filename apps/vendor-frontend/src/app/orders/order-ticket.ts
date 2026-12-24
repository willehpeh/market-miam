import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { ListedOrder } from './listed-order';
import { HandOverConfirmation } from './hand-over-confirmation';
import { OrderEnding } from './order-ending';
import { PaymentPill } from './payment-pill';
import { OrdersFacade } from './orders.facade';

@Component({
  selector: 'mm-order-ticket',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HandOverConfirmation, OrderEnding, PaymentPill],
  host: {
    role: 'article',
    class: 'block overflow-hidden rounded-2xl border-l-8 shadow-soft',
    '[class]': 'look()',
  },
  template: `
    <div class="flex items-start justify-between gap-3 px-4 pt-4">
      <h3 class="text-2xl leading-8 font-bold text-ink">
        n° {{ order().number() }}
        @if (order().customerName(); as name) {
          <span class="ml-1 text-lg font-normal">{{ name }}</span>
        }
      </h3>
      @if (order().fellThroughOnceAccepted()) {
        <span class="shrink-0 rounded-pill bg-surface px-3 py-1 text-sm font-bold text-danger">Ne pas préparer</span>
      } @else if (!order().holdsAnAccept()) {
        <mm-payment-pill [order]="order()" />
      }
    </div>
    <ul class="px-4 pt-2 pb-4 text-xl leading-8 text-ink">
      @for (line of order().lines(); track $index) {
        <li class="flex gap-2"><b class="w-10 shrink-0 text-brand">{{ line.quantity }} ×</b> <span>{{ line.name }}</span></li>
      }
    </ul>
    @if (order().fellThroughOnceAccepted()) {
      <div class="flex items-center gap-3 border-t border-danger/30 px-4 py-3">
        <p role="alert" class="grow font-bold text-danger"><mm-order-ending [order]="order()" /></p>
        <button type="button" class="quiet border-danger px-4 py-2 text-danger" (click)="orders.dismiss(order().orderId())">Vu</button>
      </div>
    } @else if (order().holdsAnAccept()) {
      <div class="undo mx-4 mb-4">
        <span>Acceptée</span>
        <button type="button" class="quiet" (click)="orders.takeBack(order().orderId())">Annuler</button>
        <div class="drain running" aria-hidden="true"><span></span></div>
      </div>
    } @else {
      @if (order().unsent()) {
        <p role="alert" class="px-4 pb-3 text-sm text-danger">La remise n’a pas pu être enregistrée. Réessayez.</p>
      }
      <div class="flex items-center gap-3 border-t border-line px-4 py-3">
        @if (order().isPaid()) {
          <button type="button" class="min-h-11 bg-transparent p-0 text-base font-bold whitespace-nowrap text-ink-soft underline underline-offset-2 shadow-none hover:bg-transparent hover:text-ink" (click)="confirmation.ask()">Remis sans code</button>
          <mm-hand-over-confirmation #confirmation [marketId]="marketId()" [order]="order()" />
        }
        <button type="button" class="quiet ml-auto px-4 py-2" (click)="ready.emit()">Prête</button>
      </div>
    }
  `,
})
export class OrderTicket {
  protected readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();
  readonly order = input.required<ListedOrder>();
  readonly ready = output();

  protected readonly look = computed(() => {
    if (this.order().fellThroughOnceAccepted()) {
      return 'border-l-danger bg-danger-soft';
    }
    return this.order().isPaid() ? 'border-l-success bg-surface' : 'border-l-line-strong bg-surface';
  });
}
