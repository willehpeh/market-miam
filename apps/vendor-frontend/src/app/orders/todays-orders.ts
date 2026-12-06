import { Component, computed, input } from '@angular/core';
import { ListedOrder, ListedOrderView } from './listed-order';

@Component({
  selector: 'mm-todays-orders',
  template: `
    <section aria-labelledby="new-orders-heading">
      <h2 id="new-orders-heading">Nouvelles · {{ listed().length }}</h2>
      @for (order of listed(); track order.number()) {
        <article>
          <h3>n° {{ order.number() }}</h3>
          <p>{{ order.total() }}</p>
          <p>reçue à {{ order.receivedAt() }}</p>
          @for (line of order.lines(); track $index) {
            <p>{{ line.quantity }} × {{ line.name }}</p>
          }
        </article>
      }
    </section>
  `,
})
export class TodaysOrders {
  readonly orders = input.required<ListedOrderView[]>();

  protected readonly listed = computed(() => this.orders().map((order) => new ListedOrder(order)));
}
