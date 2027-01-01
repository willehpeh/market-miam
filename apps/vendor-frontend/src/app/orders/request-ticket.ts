import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Now } from '../core/now';
import { ListedOrder } from './listed-order';
import { FallenOrderNotice } from './fallen-order-notice';
import { MinutesLeft } from './minutes-left';
import { OrderedDishes } from './ordered-dishes';
import { OrdersFacade } from './orders.facade';
import { OrderTitle } from './order-title';
import { MarkRanOut } from './mark-ran-out';
import { RanOutLines } from './ran-out-lines';
import { RanOutSelection } from './ran-out-selection';

@Component({
  selector: 'mm-request-ticket',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FallenOrderNotice, MinutesLeft, OrderedDishes, OrderTitle, MarkRanOut, RanOutLines],
  host: {
    role: 'article',
    class: 'block overflow-hidden rounded-card border-l-8 shadow-soft',
    '[class]': "order().fellThroughUnanswered() ? 'border-l-danger bg-danger-soft' : 'border-l-warn-soft bg-surface'",
  },
  template: `
    <mm-order-title [order]="order()">
      @if (order().isToAnswer()) {
        <mm-minutes-left [minutes]="order().minutesToAnswerAt(now())" />
      }
    </mm-order-title>
    @if (selection(); as ranOut) {
      <mm-ran-out-lines class="px-2 pt-2 pb-4 text-lg lg:text-xl lg:leading-8" [selection]="ranOut" />
    } @else {
      <mm-ordered-dishes [order]="order()" />
    }
    @if (order().fellThroughUnanswered()) {
      <mm-fallen-order-notice [order]="order()" />
    } @else {
      <p class="flex justify-between px-4 pb-3 text-lg font-bold text-ink"><span>Total</span> <span>{{ order().total().label() }}</span></p>
      @if (order().failedToSend()) {
        <p role="alert" class="px-4 pb-3 text-sm text-danger">La réponse n’a pas pu être envoyée. Réessayez.</p>
      }
      @if (selection(); as ranOut) {
        <mm-mark-ran-out class="px-4 pb-4" [marketId]="marketId()" [selection]="ranOut" (closed)="selection.set(undefined)" />
      } @else {
        <div class="grid grid-cols-[auto_1fr] gap-2 px-4 pb-4">
          <button type="button" class="quiet text-base whitespace-nowrap" (click)="selection.set(ranOutAmongItsLines())">Plat épuisé</button>
          <button type="button" class="text-base" (click)="orders.accept(marketId(), order().orderId())">Accepter</button>
        </div>
      }
    }
  `,
})
export class RequestTicket {
  protected readonly orders = inject(OrdersFacade);
  protected readonly now = inject(Now).time();

  readonly marketId = input.required<string>();
  readonly order = input.required<ListedOrder>();

  protected readonly selection = signal<RanOutSelection | undefined>(undefined);

  protected ranOutAmongItsLines(): RanOutSelection {
    return new RanOutSelection(this.order().lines());
  }
}
