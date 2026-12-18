import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'mm-code-keypad',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <button type="button" class="mt-4 w-full" (click)="keypad.showModal()">Saisir un code</button>
    <dialog #keypad aria-labelledby="keypad-heading">
      <h2 id="keypad-heading">Code du client</h2>
    </dialog>
  `,
})
export class CodeKeypad {}
