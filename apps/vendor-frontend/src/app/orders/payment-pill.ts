import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ListedOrder } from './listed-order';

@Component({
  selector: 'mm-payment-pill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'shrink-0 rounded-pill px-3 py-1 text-sm font-bold',
    '[class]': "order().isPaid() ? 'bg-success-soft text-success' : 'bg-surface-sunk text-muted'",
  },
  template: `{{ order().isPaid() ? 'Payée' : 'Paiement…' }}`,
})
export class PaymentPill {
  readonly order = input.required<ListedOrder>();
}
