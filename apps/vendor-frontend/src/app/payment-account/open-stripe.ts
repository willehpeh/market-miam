import { ChangeDetectionStrategy, Component, output } from '@angular/core';

@Component({
  selector: 'mm-open-stripe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `<button type="button" (click)="open.emit()">Ouvrir mon Stripe</button>`,
})
export class OpenStripe {
  readonly open = output();
}
