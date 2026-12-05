import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-alert',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'alert', class: 'block font-semibold text-brand' },
  template: `<ng-content />`,
})
export class Alert {}
