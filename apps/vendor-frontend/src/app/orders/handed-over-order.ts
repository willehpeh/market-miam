import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ListedOrder } from './listed-order';

@Component({
  selector: 'mm-handed-over-order',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'article', class: 'flex items-start gap-4' },
  template: `
    <div class="min-w-0 grow">
      <h3 class="text-xl font-bold text-ink">
        n° {{ order().number() }}
        @if (order().customerName(); as name) {
          · {{ name }}
        }
      </h3>
      <ul class="text-ink-soft">
        @for (line of order().lines(); track $index) {
          <li>{{ line.quantity }} × {{ line.name }}</li>
        }
      </ul>
    </div>
    <div class="shrink-0 text-right">
      <p class="text-lg font-bold text-ink">{{ order().total().label() }}</p>
      <p class="text-sm text-muted">{{ order().collectedAt() }}</p>
      @if (order().wasCollectedWithoutCode()) {
        <p class="mt-1 rounded-pill bg-warn-soft px-3 py-1 text-sm font-bold text-warn">sans code</p>
      }
    </div>
  `,
})
export class HandedOverOrder {
  readonly order = input.required<ListedOrder>();
}
