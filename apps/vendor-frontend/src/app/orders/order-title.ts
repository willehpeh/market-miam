import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ListedOrder } from './listed-order';

@Component({
  selector: 'mm-order-title',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-start justify-between gap-3 px-4 pt-4' },
  template: `
    <h3 class="text-[1.75rem] leading-8 font-bold text-ink">
      n° {{ order().number() }}
      @if (order().customerName(); as name) {
        <span class="inline-block font-sans text-lg font-normal">{{ name }}</span>
      }
    </h3>
    <ng-content />
  `,
})
export class OrderTitle {
  readonly order = input.required<ListedOrder>();
}
