import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ListedOrder } from './listed-order';

@Component({
  selector: 'mm-ordered-dishes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block px-4 pt-2 pb-4' },
  template: `
    <ul class="text-lg text-ink lg:text-xl lg:leading-8">
      @for (line of order().lines(); track $index) {
        <li class="flex gap-2"><b class="w-10 shrink-0 text-brand">{{ line.quantity }} ×</b>&ngsp;<span>{{ line.name }}</span></li>
      }
    </ul>
  `,
})
export class OrderedDishes {
  readonly order = input.required<ListedOrder>();
}
