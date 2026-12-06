import { Component, computed, input } from '@angular/core';
import { ListedOrder, ListedOrderView } from './listed-order';

@Component({
  selector: 'mm-todays-orders',
  template: `
    @if (listed().length) {
      <section aria-labelledby="new-orders-heading" class="flex flex-col gap-2">
        <h2 id="new-orders-heading" class="mt-2 text-sm font-bold tracking-wide text-muted uppercase">Nouvelles · {{ listed().length }}</h2>
        @for (order of listed(); track order.number()) {
          <article class="flex flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h3 class="text-xl leading-7 text-ink">n° {{ order.number() }}</h3>
                <p class="text-sm text-muted">reçue à {{ order.receivedAt() }}</p>
              </div>
              <p class="text-xl leading-7 font-bold text-ink">{{ order.total() }}</p>
            </div>
            <ul>
              @for (line of order.lines(); track $index) {
                <li class="text-ink">{{ line.quantity }} × {{ line.name }}</li>
              }
            </ul>
          </article>
        }
      </section>
    } @else {
      <div role="status" class="flex flex-col items-center gap-2 px-8 py-16 text-center">
        <span class="mb-2 grid size-16 place-items-center rounded-full bg-surface-sunk text-muted">
          <svg width="26" height="26" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true">
            <path d="M14 2.2C22.5-1.7 32.5-.3 39.6 5.8L80 40.4 120.4 5.8c9-7.7 22.3-7.7 31.2 0L192 40.4 232.4 5.8c9-7.7 22.2-7.7 31.2 0L304 40.4 344.4 5.8c7.1-6.1 17.1-7.5 25.6-3.6S384 14.6 384 24l0 464c0 9.4-5.5 17.9-14 21.8s-18.5 2.5-25.6-3.6l-40.4-34.6-40.4 34.6c-9 7.7-22.2 7.7-31.2 0l-40.4-34.6-40.4 34.6c-9 7.7-22.3 7.7-31.2 0L80 471.6 39.6 506.2c-7.1 6.1-17.1 7.5-25.6 3.6S0 497.4 0 488L0 24C0 14.6 5.5 6.1 14 2.2zM104 136c-13.3 0-24 10.7-24 24s10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0zM80 352c0 13.3 10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0c-13.3 0-24 10.7-24 24zm24-120c-13.3 0-24 10.7-24 24s10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0z" />
          </svg>
        </span>
        <p class="text-lg leading-7 font-bold text-ink">Pas encore de commande.</p>
        <p class="max-w-65 text-sm text-ink-soft">Elles s’affichent ici dès qu’un client commande.</p>
      </div>
    }
  `,
})
export class TodaysOrders {
  readonly orders = input.required<ListedOrderView[]>();

  protected readonly listed = computed(() => this.orders().map((order) => new ListedOrder(order)));
}
