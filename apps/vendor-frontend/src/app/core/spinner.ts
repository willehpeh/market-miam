import { ChangeDetectionStrategy, Component, input } from '@angular/core';

// The one loading indicator, labelled per context — role and aria-label live here, so a
// spinner cannot ship silent.
@Component({
  selector: 'mm-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      role="status"
      [attr.aria-label]="label()"
      [attr.aria-describedby]="describedBy()"
      class="animate-spin rounded-full border-line-strong border-t-brand"
      [class]="small() ? 'size-5 border-2' : 'size-8 border-4'"
    ></div>
  `,
})
export class Spinner {
  readonly label = input.required<string>();
  readonly small = input(false);
  readonly describedBy = input<string | null>(null);
}
