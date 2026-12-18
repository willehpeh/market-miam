import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { OrdersFacade } from './orders.facade';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

const CODE_LENGTH = 6;

@Component({
  selector: 'mm-code-keypad',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <button type="button" class="mt-4 w-full" (click)="keypad.showModal()">Saisir un code</button>
    <dialog #keypad aria-labelledby="keypad-heading">
      <h2 id="keypad-heading">Code du client</h2>
      <button type="button" class="quiet" (click)="keypad.close()">Fermer</button>
      @if (answer(); as answer) {
        @if ('order' in answer) {
          <article>
            @switch (answer.outcome) {
              @case ('already-collected') {
                <h3>n° {{ answer.order.number }} · déjà remise.</h3>
                <p>Vérifier avec le client.</p>
              }
              @case ('refunded') {
                <h3>n° {{ answer.order.number }} · remboursée.</h3>
                <p>Ne pas remettre.</p>
              }
              @case ('disputed') {
                <h3>n° {{ answer.order.number }} · paiement contesté par le client.</h3>
                <p>Ne pas remettre.</p>
              }
              @case ('forfeited') {
                <h3>n° {{ answer.order.number }} · remboursée à la fermeture du stand.</h3>
                <p>Ne pas remettre.</p>
              }
              @default {
                <h3>n° {{ answer.order.number }} · remise</h3>
              }
            }
            <ul>
              @for (line of answer.order.lines; track $index) {
                <li>{{ line.quantity }} × {{ line.name }}</li>
              }
            </ul>
          </article>
        } @else {
          <p role="alert">
            @switch (answer.outcome) {
              @case ('too-many') {
                Trop de codes à la suite. Réessayez dans une minute.
              }
              @case ('unsent') {
                Le code n’a pas pu être vérifié. Réessayez.
              }
              @default {
                Aucune commande payée aujourd’hui n’a ce code. Vérifiez-le avec le client.
              }
            }
          </p>
        }
      }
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
  private readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();

  protected readonly digits = DIGITS;
  private readonly typed = signal<string | null>(null);
  private readonly sent = signal('');
  private readonly entry = computed(() => this.orders.codeEntry(this.marketId()));
  protected readonly answer = computed(() => {
    const entry = this.entry()();
    return this.typed() === null && entry?.code === this.sent() ? entry : undefined;
  });
  private readonly shown = computed(() => this.typed() ?? (['unmatched', 'too-many', 'unsent'].includes(this.answer()?.outcome ?? '') ? this.sent() : ''));
  protected readonly pairs = computed(() => this.shown().match(/.{1,2}/g)?.join(' ') ?? '');

  protected type(digit: string): void {
    const code = this.shown() + digit;
    if (code.length < CODE_LENGTH) {
      this.typed.set(code);
    } else if (code.length === CODE_LENGTH) {
      this.sent.set(code);
      this.typed.set(null);
      this.orders.enterCode(this.marketId(), code);
    }
  }

  protected erase(): void {
    this.typed.set(this.shown().slice(0, -1));
  }
}
