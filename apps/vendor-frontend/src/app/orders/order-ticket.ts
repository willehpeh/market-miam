import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ListedOrder } from './listed-order';
import { FallenOrderNotice } from './fallen-order-notice';
import { HandOverConfirmation } from './hand-over-confirmation';
import { UnsentAnswerNotice } from './unsent-answer-notice';
import { OrderedDishes } from './ordered-dishes';
import { OrderTitle } from './order-title';
import { PaymentPill } from './payment-pill';
import { ReadyOrders } from './ready-orders';

@Component({
  selector: 'mm-order-ticket',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FallenOrderNotice, HandOverConfirmation, UnsentAnswerNotice, OrderedDishes, OrderTitle, PaymentPill],
  host: {
    role: 'article',
    class: 'block overflow-hidden rounded-2xl border-l-8 shadow-soft',
    '[class]': 'look()',
  },
  template: `
    <mm-order-title [order]="order()">
      @if (order().fellThroughOnceAccepted()) {
        <span class="shrink-0 rounded-pill bg-surface px-3 py-1 text-sm font-bold text-danger">Ne pas préparer</span>
      } @else if (!order().acceptIsUnsent()) {
        <mm-payment-pill [order]="order()" />
      }
    </mm-order-title>
    <mm-ordered-dishes [order]="order()" />
    @if (order().fellThroughOnceAccepted()) {
      <mm-fallen-order-notice [order]="order()" />
    } @else if (order().acceptIsUnsent()) {
      <mm-unsent-answer-notice [order]="order()" />
    } @else {
      @if (order().failedToSend()) {
        <p role="alert" class="px-4 pb-3 text-sm text-danger">La remise n’a pas pu être enregistrée. Réessayez.</p>
      }
      <div class="flex items-center gap-3 border-t border-line px-4 py-3">
        @if (order().isPaid()) {
          <button type="button" class="min-h-11 bg-transparent p-0 text-base font-bold whitespace-nowrap text-ink-soft underline underline-offset-2 shadow-none hover:bg-transparent hover:text-ink" (click)="confirmation.ask()">Remis sans code</button>
          <mm-hand-over-confirmation #confirmation class="contents" [marketId]="marketId()" [order]="order()" />
        }
        <button type="button" class="quiet text-base ml-auto px-4 py-2" (click)="ready.add(order())">Prête</button>
      </div>
    }
  `,
})
export class OrderTicket {
  protected readonly ready = inject(ReadyOrders);

  readonly marketId = input.required<string>();
  readonly order = input.required<ListedOrder>();

  protected readonly look = computed(() => {
    if (this.order().fellThroughOnceAccepted()) {
      return 'border-l-danger bg-danger-soft';
    }
    return this.order().isPaid() ? 'border-2 border-brand bg-surface' : 'border-l-line-strong bg-surface';
  });
}
