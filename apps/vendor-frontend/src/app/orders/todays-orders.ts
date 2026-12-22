import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ListedOrder } from './listed-order';
import { OrdersFacade } from './orders.facade';
import { OrderCard } from './order-card';

@Component({
  selector: 'mm-todays-orders',
  host: { '[class.contents]': 'inColumns()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrderCard],
  template: `
    @if (newOrders().length || inColumns()) {
      <section aria-labelledby="new-orders-heading" class="flex flex-col gap-2">
        <h2 id="new-orders-heading" class="mt-2 text-sm font-bold tracking-wide text-muted uppercase">Nouvelles@if (ordersAwaitingAnswer()) { · {{ ordersAwaitingAnswer() }}}</h2>
        @for (order of newOrders(); track order.number()) {
          <mm-order-card [marketId]="marketId()" [order]="order" />
        } @empty {
          <p role="status" class="rounded-card border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Aucune nouvelle commande</p>
        }
      </section>
    }
    <div [class]="inColumns() ? 'flex flex-col gap-2' : 'contents'">
      @if (ordersToHandOver().length || inColumns()) {
        <section aria-labelledby="orders-to-hand-over-heading" class="flex flex-col gap-2">
          <h2 id="orders-to-hand-over-heading" class="mt-2 text-sm font-bold tracking-wide text-muted uppercase">À remettre@if (ordersAwaitingHandOver()) { · {{ ordersAwaitingHandOver() }}}</h2>
          @for (order of ordersToHandOver(); track order.number()) {
            <mm-order-card [marketId]="marketId()" [order]="order" />
          } @empty {
            <p role="status" class="rounded-card border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Rien à remettre</p>
          }
        </section>
      }
      @if (handedOverOrders().length) {
        <section aria-labelledby="handed-over-heading">
          <details>
            <summary class="mt-2 cursor-pointer text-muted">
              <h2 id="handed-over-heading" class="inline text-sm font-bold tracking-wide uppercase">Remises · {{ handedOverOrders().length }}</h2>
            </summary>
            <div class="mt-2 flex flex-col gap-2">
              @for (order of handedOverOrders(); track order.number()) {
                <mm-order-card [marketId]="marketId()" [order]="order" />
              }
            </div>
          </details>
        </section>
      }
      @if (!listedOrders().length && !inColumns()) {
        <div role="status" class="flex flex-col items-center gap-2 px-8 py-16 text-center">
          <span class="mb-2 grid size-16 place-items-center rounded-full bg-surface-sunk text-muted">
            <svg width="26" height="26" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true">
              <path d="M14 2.2C22.5-1.7 32.5-.3 39.6 5.8L80 40.4 120.4 5.8c9-7.7 22.3-7.7 31.2 0L192 40.4 232.4 5.8c9-7.7 22.2-7.7 31.2 0L304 40.4 344.4 5.8c7.1-6.1 17.1-7.5 25.6-3.6S384 14.6 384 24l0 464c0 9.4-5.5 17.9-14 21.8s-18.5 2.5-25.6-3.6l-40.4-34.6-40.4 34.6c-9 7.7-22.2 7.7-31.2 0l-40.4-34.6-40.4 34.6c-9 7.7-22.3 7.7-31.2 0L80 471.6 39.6 506.2c-7.1 6.1-17.1 7.5-25.6 3.6S0 497.4 0 488L0 24C0 14.6 5.5 6.1 14 2.2zM104 136c-13.3 0-24 10.7-24 24s10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0zM80 352c0 13.3 10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0c-13.3 0-24 10.7-24 24zm24-120c-13.3 0-24 10.7-24 24s10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0z" />
            </svg>
          </span>
          <p class="text-lg leading-7 font-bold text-ink">Pas encore de commande</p>
        </div>
      }
      <ng-content />
    </div>
  `,
})
export class TodaysOrders {
  private readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();
  readonly inColumns = input(false);

  private readonly today = computed(() => this.orders.today(this.marketId()));
  protected readonly listedOrders = computed(() => this.today()().map((order) => new ListedOrder(order)));
  protected readonly newOrders = computed(() => this.listedOrders().filter((order) => order.awaitsAnswer() || (order.awaitsDismissal() && !order.wasAccepted())));
  protected readonly ordersAwaitingAnswer = computed(() => this.listedOrders().filter((order) => order.awaitsAnswer()).length);
  protected readonly ordersToHandOver = computed(() => [
    ...this.listedOrders().filter((order) => order.isPaid()),
    ...this.listedOrders().filter((order) => order.awaitsPayment()),
    ...this.listedOrders().filter((order) => order.awaitsDismissal() && order.wasAccepted()),
  ]);
  protected readonly ordersAwaitingHandOver = computed(() => this.listedOrders().filter((order) => order.awaitsHandOver()).length);
  protected readonly handedOverOrders = computed(() =>
    this.listedOrders()
      .filter((order) => order.wasCollected())
      .sort((order, other) => order.newestHandedOverFirst(other)),
  );
}
