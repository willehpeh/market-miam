import { Component, input } from '@angular/core';
import { ListedOrderView } from './listed-order';

@Component({
  selector: 'mm-todays-orders',
  template: `
    @for (order of orders(); track order.number) {
      <article>
        <h3>n° {{ order.number }}</h3>
        @for (line of order.lines; track $index) {
          <p>{{ line.name }}</p>
        }
      </article>
    }
  `,
})
export class TodaysOrders {
  readonly orders = input.required<ListedOrderView[]>();
}
