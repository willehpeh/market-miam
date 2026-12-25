import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PageStatus } from './page-status';

@Component({
  selector: 'app-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'grid min-h-dvh place-items-center p-8 text-center' },
  template: `<p class="text-ink-soft"><ng-content /></p>`,
})
export class NotFound {
  constructor() {
    inject(PageStatus).notFound();
  }
}
