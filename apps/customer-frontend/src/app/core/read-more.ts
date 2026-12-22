import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';

const LONGEST_SHOWN_WHOLE = 140;

@Component({
  selector: 'app-read-more',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <p class="whitespace-pre-line" [class.line-clamp-3]="folded()">{{ text() }}</p>
    @if (folded()) {
      <button type="button" class="mt-1 font-semibold text-ink underline" aria-expanded="false" (click)="opened.set(true)">Lire la suite</button>
    }
  `,
})
export class ReadMore {
  readonly text = input.required<string>();
  protected readonly opened = linkedSignal({ source: this.text, computation: () => false });
  protected readonly folded = computed(() => this.text().length > LONGEST_SHOWN_WHOLE && !this.opened());
}
