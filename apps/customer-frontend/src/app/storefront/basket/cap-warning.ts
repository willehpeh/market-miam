import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Alert } from '../../core/alert';
import { ORDER_CAP } from './order-cap';

export const CAP_WARNING = 'cap-warning';

@Component({
  selector: 'app-cap-warning',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert],
  host: { id: CAP_WARNING, class: 'block' },
  template: `
    @if (alerted()) {
      <app-alert>{{ warning }}</app-alert>
    } @else {
      <p class="text-sm text-ink-soft">{{ warning }}</p>
    }
  `,
})
export class CapWarning {
  readonly alerted = input(false);
  protected readonly warning = `Une commande ne peut pas dépasser ${ORDER_CAP.label()}.`;
}
