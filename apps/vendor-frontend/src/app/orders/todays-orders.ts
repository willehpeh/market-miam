import { Component, input } from '@angular/core';
import { ListedOrderView } from './listed-order';
import { formatTime } from '../core/french-date';
import { Euros } from '../core/euros';

@Component({
  selector: 'mm-todays-orders',
  template: `
    @for (order of orders(); track order.number) {
      <article>
        <h3>n° {{ order.number }}</h3>
        <p>{{ total(order) }}</p>
        <p>reçue à {{ formatTime(order.receivedAt) }}</p>
        @for (line of order.lines; track $index) {
          <p>{{ line.quantity }} × {{ line.name }}</p>
        }
      </article>
    }
  `,
})
export class TodaysOrders {
  readonly orders = input.required<ListedOrderView[]>();

  protected readonly formatTime = formatTime;

  protected total(order: ListedOrderView): string {
    return Euros.ofCents(order.total).label();
  }
}
