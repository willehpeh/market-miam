import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { OrdersFacade } from './orders.facade';
import { AnsweredCode } from './code-entry';
import { CodeVerdict } from './code-verdict';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

const CODE_LENGTH = 6;

const PAIRS_OF_PLACES = [[0, 1], [2, 3], [4, 5]];

@Component({
  selector: 'mm-code-keypad',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CodeVerdict],
  template: `
    <button type="button" class="w-full bg-brand hover:bg-brand-deep active:bg-brand-deep" (click)="open(keypad)">Saisir un code</button>
    <dialog #keypad aria-labelledby="keypad-heading" [attr.aria-describedby]="waiting() ? 'keypad-waiting' : null" (close)="forget()" class="m-0 h-dvh max-h-none w-full max-w-none bg-canvas backdrop:bg-ink/40 lg:m-auto lg:h-[min(40rem,calc(100dvh-4rem))] lg:max-w-md lg:rounded-3xl">
      <div class="mx-auto flex h-full max-w-md flex-col gap-4 p-5">
        <div class="flex min-h-11 items-center justify-between gap-2">
          <h2 id="keypad-heading" class="text-lg font-bold text-ink">Code du client</h2>
          @if (waiting()) {
            <p id="keypad-waiting" class="rounded-pill bg-warn-soft px-3 py-1 text-sm font-bold text-warn">{{ waiting() }} {{ waiting() > 1 ? 'demandes' : 'demande' }} en attente</p>
          }
          @if (!found()) {
            <button type="button" class="quiet text-base" (click)="leave(keypad)">Fermer</button>
          }
        </div>
        @if (found(); as found) {
          <mm-code-verdict [outcome]="found.outcome" [order]="found.order" (closed)="leave(keypad)" />
        } @else {
          <div aria-live="polite" class="flex min-h-32 flex-col justify-end">
            @if (checking()) {
              <p role="status" class="text-center text-ink-soft">Vérification…</p>
            }
            @if (answer(); as answer) {
              <p role="alert" class="text-danger">
                @switch (answer.outcome()) {
                  @case ('too-many') {
                    Trop de codes erronés : attendez une minute puis réessayez.
                  }
                  @case ('failed-to-send') {
                    Le code n’a pas pu être vérifié. Réessayez.
                  }
                  @default {
                    Ce code ne correspond à aucune commande.
                  }
                }
              </p>
            }
          </div>
          <output aria-label="Code saisi" class="code-digits">
            @for (pair of pairs; track pair) {
              <span>@for (place of pair; track place) {<span [class.next]="place === shown().length">{{ shown()[place] }}</span>}</span>{{ ' ' }}
            }
          </output>
          <div class="mt-auto grid grid-cols-3 gap-3">
            @for (digit of digits; track digit) {
              <button type="button" class="quiet h-16 text-2xl" [disabled]="checking()" (click)="type(digit)">{{ digit }}</button>
            }
            <span></span>
            <button type="button" class="quiet h-16 text-2xl" [disabled]="checking()" (click)="type('0')">0</button>
            <button type="button" class="quiet text-base h-16" [disabled]="checking()" (click)="erase()">Effacer</button>
          </div>
        }
      </div>
    </dialog>
  `,
})
export class CodeKeypad {
  private readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();
  readonly waiting = input(0);
  readonly opened = output();
  readonly closed = output();

  protected readonly digits = DIGITS;
  protected readonly pairs = PAIRS_OF_PLACES;
  private readonly typed = signal<string | null>(null);
  private readonly sent = signal('');
  private readonly entry = computed(() => this.orders.codeEntry(this.marketId()));
  protected readonly answer = computed(() => {
    const entry = this.entry()();
    return this.typed() === null && entry?.code === this.sent() ? new AnsweredCode(entry) : undefined;
  });
  protected readonly checking = computed(() => this.typed() === null && this.sent() !== '' && this.entry()() === undefined);
  protected readonly found = computed(() => this.answer()?.found());
  protected readonly shown = computed(() => this.typed() ?? (this.checking() ? this.sent() : ''));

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

  protected open(keypad: HTMLDialogElement): void {
    keypad.showModal();
    this.opened.emit();
  }

  protected leave(keypad: HTMLDialogElement): void {
    this.forget();
    keypad.close();
  }

  protected forget(): void {
    this.typed.set(null);
    this.sent.set('');
    this.closed.emit();
  }

  protected erase(): void {
    this.typed.set(this.shown().slice(0, -1));
  }
}
