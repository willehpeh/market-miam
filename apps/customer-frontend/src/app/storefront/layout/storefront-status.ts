import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { StorefrontStatusViewModel } from '../storefront-status';

@Component({
  selector: 'app-storefront-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  styles: `
    section {
      container-type: inline-size;
    }
    .headline {
      font-size: clamp(0.9375rem, 4.75cqi, 1.0625rem);
      text-wrap: balance;
    }
    .detail {
      text-wrap: balance;
    }
  `,
  template: `
    <section role="status" aria-label="État du stand">
      <p class="headline flex items-center gap-2.5 font-bold text-ink">
        <span
          aria-hidden="true"
          class="size-2.5 shrink-0 rounded-full ring-4"
          [class.bg-success]="status().tone === 'open'"
          [class.ring-success-soft]="status().tone === 'open'"
          [class.bg-warn]="status().tone === 'paused'"
          [class.ring-warn-soft]="status().tone === 'paused'"
          [class.bg-muted]="status().tone === 'quiet'"
          [class.ring-line]="status().tone === 'quiet'"
        ></span>
        <span>{{ status().headline }}</span>
      </p>
      @if (status().detail; as detail) {
        <p class="detail mt-1 text-sm text-ink lg:text-ink-soft">{{ detail }}</p>
      }
    </section>
  `,
})
export class StorefrontStatus {
  readonly status = input.required<StorefrontStatusViewModel>();
}
