import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'mm-bilan-door',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: { class: 'block' },
  template: `
    @if (judged()) {
      <p class="text-base text-ink-soft">Le bilan de ce marché est fait.</p>
      <a [routerLink]="link()" class="btn-link-alt mt-4 flex w-full justify-center">Revoir le bilan</a>
    } @else {
      <a [routerLink]="link()" class="btn-link flex w-full justify-center">Faire le bilan</a>
    }
  `,
})
export class BilanDoor {
  readonly link = input.required<readonly string[]>();
  readonly judged = input.required<boolean>();
}
