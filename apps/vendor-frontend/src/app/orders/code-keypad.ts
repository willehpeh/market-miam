import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

@Component({
  selector: 'mm-code-keypad',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <button type="button" class="mt-4 w-full" (click)="keypad.showModal()">Saisir un code</button>
    <dialog #keypad aria-labelledby="keypad-heading">
      <h2 id="keypad-heading">Code du client</h2>
      <output aria-label="Code saisi">{{ pairs() }}</output>
      <div class="grid grid-cols-3 gap-2">
        @for (digit of digits; track digit) {
          <button type="button" class="quiet" (click)="type(digit)">{{ digit }}</button>
        }
        <button type="button" class="quiet" (click)="erase()">Effacer</button>
      </div>
    </dialog>
  `,
})
export class CodeKeypad {
  protected readonly digits = DIGITS;
  private readonly typed = signal('');
  protected readonly pairs = computed(() => this.typed().match(/.{1,2}/g)?.join(' ') ?? '');

  protected type(digit: string): void {
    this.typed.update((typed) => typed + digit);
  }

  protected erase(): void {
    this.typed.update((typed) => typed.slice(0, -1));
  }
}
