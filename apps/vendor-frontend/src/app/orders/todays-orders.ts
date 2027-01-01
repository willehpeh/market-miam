import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ListedOrder } from './listed-order';
import { OrdersFacade } from './orders.facade';
import { HandedOverOrder } from './handed-over-order';
import { OrderTicket } from './order-ticket';
import { Preparation } from './preparation';
import { ReadyOrder } from './ready-order';
import { ReadyOrders } from './ready-orders';
import { RequestTicket } from './request-ticket';

@Component({
  selector: 'mm-todays-orders',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HandedOverOrder, OrderTicket, ReadyOrder, RequestTicket],
  template: `
    @if (listedOrders().length) {
      @if (requests().length) {
        <section aria-labelledby="requests-heading" class="flex flex-col gap-3">
          <h2 id="requests-heading" class="mt-2 text-sm font-bold tracking-wide text-ink uppercase">Demandes · {{ requestsToAnswer() }}</h2>
          @for (order of requests(); track order.orderId()) {
            <mm-request-ticket [marketId]="marketId()" [order]="order" />
          }
        </section>
      }
      @if (preparation().tickets().length) {
        <section aria-labelledby="to-prepare-heading" class="mt-4 flex flex-col gap-3">
          <h2 id="to-prepare-heading" class="mt-2 text-sm font-bold tracking-wide text-ink uppercase">À préparer · {{ preparation().toPrepare().length }}</h2>
          @for (order of preparation().tickets(); track order.orderId()) {
            <mm-order-ticket [marketId]="marketId()" [order]="order" />
          }
        </section>
      }
      @if (preparation().readyOrders().length) {
        <section aria-labelledby="ready-heading" class="mt-4 flex flex-col gap-3">
          <h2 id="ready-heading" class="mt-2 text-sm font-bold tracking-wide text-ink uppercase">Prêtes · {{ preparation().readyOrders().length }} <span class="font-sans font-normal tracking-normal text-muted normal-case">· en attente du client</span></h2>
          @for (order of preparation().readyOrders(); track order.orderId()) {
            <mm-ready-order [marketId]="marketId()" [order]="order" />
          }
        </section>
      }
      @if (handedOver().length) {
        <section aria-labelledby="handed-over-heading" class="mt-4">
          <details>
            <summary class="mt-2 cursor-pointer text-muted">
              <h2 id="handed-over-heading" class="inline text-sm font-bold tracking-wide uppercase">Remises · {{ handedOver().length }}</h2>
            </summary>
            <div class="mt-3 divide-y divide-line rounded-2xl bg-surface px-4 shadow-soft">
              @for (order of handedOver(); track order.orderId()) {
                <mm-handed-over-order class="py-3" [order]="order" />
              }
            </div>
          </details>
        </section>
      }
    } @else {
      <div role="status" class="flex flex-col items-center gap-2 px-8 py-16 text-center">
        <span class="mb-2 grid size-16 place-items-center rounded-full bg-surface-sunk text-muted">
          <svg width="26" height="26" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true">
            <path d="M14 2.2C22.5-1.7 32.5-.3 39.6 5.8L80 40.4 120.4 5.8c9-7.7 22.3-7.7 31.2 0L192 40.4 232.4 5.8c9-7.7 22.2-7.7 31.2 0L304 40.4 344.4 5.8c7.1-6.1 17.1-7.5 25.6-3.6S384 14.6 384 24l0 464c0 9.4-5.5 17.9-14 21.8s-18.5 2.5-25.6-3.6l-40.4-34.6-40.4 34.6c-9 7.7-22.2 7.7-31.2 0l-40.4-34.6-40.4 34.6c-9 7.7-22.3 7.7-31.2 0L80 471.6 39.6 506.2c-7.1 6.1-17.1 7.5-25.6 3.6S0 497.4 0 488L0 24C0 14.6 5.5 6.1 14 2.2zM104 136c-13.3 0-24 10.7-24 24s10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0zM80 352c0 13.3 10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0c-13.3 0-24 10.7-24 24zm24-120c-13.3 0-24 10.7-24 24s10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0z" />
          </svg>
        </span>
        <p class="text-lg leading-7 font-bold text-ink">Pas encore de demande</p>
      </div>
    }
  `,
})
export class TodaysOrders {
  private readonly orders = inject(OrdersFacade);
  private readonly markedReady = inject(ReadyOrders);

  readonly marketId = input.required<string>();

  private readonly today = computed(() => this.orders.today(this.marketId()));
  protected readonly listedOrders = computed(() => this.today()().map((order) => new ListedOrder(order)));
  protected readonly requests = computed(() => this.listedOrders().filter((order) => order.isToAnswer() || order.fellThroughUnanswered()));
  protected readonly requestsToAnswer = computed(() => this.requests().filter((order) => order.isToAnswer()).length);
  protected readonly preparation = computed(() => Preparation.of(this.listedOrders(), this.markedReady));
  protected readonly handedOver = computed(() =>
    this.listedOrders()
      .filter((order) => order.wasCollected())
      .sort((order, other) => order.newestHandedOverFirst(other)),
  );
}
