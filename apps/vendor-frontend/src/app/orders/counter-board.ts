import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'mm-counter-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="to-prepare-heading">
      <h2 id="to-prepare-heading" class="text-sm font-bold tracking-wide text-muted uppercase">À préparer</h2>
    </section>
  `,
})
export class CounterBoard {}
