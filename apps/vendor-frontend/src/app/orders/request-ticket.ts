import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Now } from '../core/now';
import { ListedOrder } from './listed-order';
import { FallenOrderNotice } from './fallen-order-notice';
import { UnsentAnswerNotice } from './unsent-answer-notice';
import { MinutesLeft } from './minutes-left';
import { OrderedDishes } from './ordered-dishes';
import { OrdersFacade } from './orders.facade';
import { OrderTitle } from './order-title';
import { WhichDishRanOut } from './which-dish-ran-out';

@Component({
  selector: 'mm-request-ticket',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FallenOrderNotice, UnsentAnswerNotice, MinutesLeft, OrderedDishes, OrderTitle, WhichDishRanOut],
  host: {
    role: 'article',
    class: 'block overflow-hidden rounded-2xl border-l-8 shadow-soft',
    '[class]': "order().fellThroughUnanswered() ? 'border-l-danger bg-danger-soft' : 'border-l-brand bg-surface'",
  },
  template: `
    <mm-order-title [order]="order()">
      @if (order().isToAnswer()) {
        <mm-minutes-left [minutes]="order().minutesToAnswerAt(now())" />
      }
    </mm-order-title>
    <mm-ordered-dishes [order]="order()" />
    @if (order().fellThroughUnanswered()) {
      <mm-fallen-order-notice [order]="order()" />
    } @else {
      <p class="flex justify-between px-4 pb-3 text-lg font-bold text-ink"><span>Total</span> <span>{{ order().total().label() }}</span></p>
      @if (order().refusalIsUnsent()) {
        <mm-unsent-answer-notice [order]="order()" />
      } @else {
        @if (order().failedToSend()) {
          <p role="alert" class="px-4 pb-3 text-sm text-danger">La réponse n’a pas pu être envoyée. Réessayez.</p>
        }
        @if (refusing()) {
          <mm-which-dish-ran-out class="px-4 pb-4" [marketId]="marketId()" [order]="order()" (closed)="refusing.set(false)" />
        } @else {
          <div class="grid grid-cols-[1fr_2fr] gap-2 px-4 pb-4">
            <button type="button" class="quiet text-base" (click)="refusing.set(true)">Refuser</button>
            <button type="button" class="text-base" (click)="orders.accept(marketId(), order().orderId())">Accepter</button>
          </div>
        }
      }
    }
  `,
})
export class RequestTicket {
  protected readonly orders = inject(OrdersFacade);
  protected readonly now = inject(Now).time();

  readonly marketId = input.required<string>();
  readonly order = input.required<ListedOrder>();

  protected readonly refusing = signal(false);
}
