import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FoundOrder } from './code-entry';

@Component({
  selector: 'mm-code-verdict',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    @let order = this.order();
    <section role="status" aria-labelledby="verdict-order" class="flex flex-1 flex-col items-center gap-3 rounded-3xl bg-success-soft p-6 text-center">
      <span aria-hidden="true" class="grid size-16 shrink-0 place-items-center rounded-full bg-success text-3xl font-bold text-white">✓</span>
      <h3 id="verdict-order" class="text-4xl leading-tight font-bold text-ink">n° {{ order.number }}@if (order.customerName) { · {{ order.customerName }}}</h3>
      <p class="text-lg font-bold text-success">Code valide</p>
      <ul class="mt-2 text-2xl leading-9 text-ink">
        @for (line of order.lines; track $index) {
          <li>{{ line.quantity }} × {{ line.name }}</li>
        }
      </ul>
      <button type="button" class="mt-auto h-16 w-full text-xl" (click)="closed.emit()">Commande remise</button>
    </section>
  `,
})
export class CodeVerdict {
  readonly order = input.required<FoundOrder>();
  readonly closed = output();
}
