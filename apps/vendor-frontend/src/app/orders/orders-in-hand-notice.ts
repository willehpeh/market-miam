import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { OrdersInHand } from './orders-in-hand';

@Component({
  selector: 'mm-orders-in-hand-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block text-sm text-ink-soft' },
  template: `<ng-content /> répondez à {{ named(orders().toAnswer()) }}.`,
})
export class OrdersInHandNotice {
  readonly orders = input.required<OrdersInHand>();

  protected named(numbers: number[]): string {
    return numbers.map((number) => `la n° ${number}`).join(' et ');
  }
}
