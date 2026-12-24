import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div role="status" [attr.aria-label]="label()" class="size-8 animate-spin rounded-full border-4 border-line-strong border-t-brand"></div>`,
})
export class Spinner {
  readonly label = input.required<string>();
}
