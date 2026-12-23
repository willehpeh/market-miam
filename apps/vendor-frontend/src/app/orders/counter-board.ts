import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ListedOrder } from './listed-order';
import { OrdersFacade } from './orders.facade';
import { OrderTicket } from './order-ticket';

@Component({
  selector: 'mm-counter-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrderTicket],
  template: `
    <section aria-labelledby="to-prepare-heading">
      <h2 id="to-prepare-heading" class="text-sm font-bold tracking-wide text-muted uppercase">À préparer · {{ tickets().length }}</h2>
      <div class="mt-3 grid grid-cols-2 items-start gap-4 min-[1180px]:grid-cols-3">
        @for (order of tickets(); track order.orderId()) {
          <mm-order-ticket [marketId]="marketId()" [order]="order" />
        }
      </div>
      @if (!tickets().length) {
        <p role="status" class="py-24 text-center text-lg text-ink-soft">Le stand est ouvert. Les commandes acceptées s’affichent ici.</p>
      }
    </section>
  `,
})
export class CounterBoard {
  private readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();

  private readonly today = computed(() => this.orders.today(this.marketId()));
  private readonly listedOrders = computed(() => this.today()().map((order) => new ListedOrder(order)));
  protected readonly tickets = computed(() =>
    this.listedOrders()
      .filter((order) => order.awaitsHandOver())
      .sort((order, other) => order.oldestAcceptedFirst(other)),
  );
}
