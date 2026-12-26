import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ListedOrder } from './listed-order';
import { OrderEnding } from './order-ending';
import { OrdersFacade } from './orders.facade';

@Component({
  selector: 'mm-fallen-order-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrderEnding],
  host: { class: 'flex items-center gap-3 border-t border-danger/30 px-4 py-3' },
  template: `
    <p role="alert" class="grow font-bold text-danger"><mm-order-ending [order]="order()" /></p>
    <button type="button" class="quiet text-base border-danger px-4 py-2 text-danger" (click)="orders.dismiss(order().orderId())">Vu</button>
  `,
})
export class FallenOrderNotice {
  protected readonly orders = inject(OrdersFacade);

  readonly order = input.required<ListedOrder>();
}
