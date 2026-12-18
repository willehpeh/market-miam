import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit } from '@angular/core';
import { OrdersFacade } from '../orders/orders.facade';
import { ListedOrder } from '../orders/listed-order';
import { OrdersInHand } from '../orders/orders-in-hand';
import { OrdersInHandNotice } from '../orders/orders-in-hand-notice';

@Component({
  selector: 'mm-save-once-clear',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrdersInHandNotice],
  host: { class: 'mt-6 flex flex-col items-center gap-2' },
  template: `
    <button
      type="submit"
      class="flex w-full max-w-xs justify-center"
      [disabled]="!ordersInHand().isClear()"
      [attr.aria-describedby]="ordersInHand().isClear() ? null : 'orders-in-hand'"
    >
      Enregistrer
    </button>
    @if (!ordersInHand().isClear()) {
      <mm-orders-in-hand-notice id="orders-in-hand" class="max-w-xs" [orders]="ordersInHand()">
        Ce marché a des commandes en cours aujourd'hui. Avant de le modifier,
      </mm-orders-in-hand-notice>
    }
  `,
})
export class SaveOnceClear implements OnInit {
  private readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();

  protected readonly ordersInHand = computed(
    () => new OrdersInHand(this.orders.today(this.marketId())().map((order) => new ListedOrder(order))),
  );

  ngOnInit(): void {
    this.orders.load(this.marketId());
  }
}
