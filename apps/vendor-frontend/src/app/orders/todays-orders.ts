import { Component, computed, input } from '@angular/core';
import { ListedOrder, ListedOrderView } from './listed-order';

@Component({
  selector: 'mm-todays-orders',
  template: `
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
  `,
})
export class TodaysOrders {
  readonly orders = input.required<ListedOrderView[]>();

  protected readonly listed = computed(() => this.orders().map((order) => new ListedOrder(order)));
}
