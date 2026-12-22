import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { OrdersFacade } from './orders.facade';
import { AnsweredCode } from './code-entry';
import { CodeVerdict } from './code-verdict';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

const CODE_LENGTH = 6;

@Component({
  selector: 'mm-code-keypad',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CodeVerdict],
  host: { class: 'sticky bottom-4 mt-6 block' },
  template: `
    <button type="button" class="w-full" (click)="keypad.showModal()">Saisir un code</button>
    <dialog #keypad aria-labelledby="keypad-heading" (close)="forget()" class="m-0 h-dvh max-h-none w-full max-w-none bg-canvas backdrop:bg-ink/40 lg:m-auto lg:h-[min(40rem,calc(100dvh-4rem))] lg:max-w-md lg:rounded-3xl">
      <div class="mx-auto flex h-full max-w-md flex-col gap-4 p-5">
        <div class="flex items-center justify-between">
          <h2 id="keypad-heading" class="text-lg font-bold text-ink">Code du client</h2>
          @if (!orderToHandOver()) {
            <button type="button" class="quiet" (click)="leave(keypad)">Fermer</button>
          }
        </div>
        @if (orderToHandOver(); as order) {
          <mm-code-verdict [order]="order" (closed)="leave(keypad)" />
        } @else {
        <div aria-live="polite" class="flex min-h-32 flex-col justify-end">
          @if (checking()) {
            <p role="status" class="text-center text-ink-soft">Vérification…</p>
          }
          @if (answer(); as answer) {
            @if (answer.order(); as order) {
              <article class="flex flex-col gap-1 rounded-card border border-line bg-surface px-4 py-3">
                <h3 class="text-xl leading-7 font-bold text-ink">
                  @switch (answer.outcome()) {
                    @case ('already-collected') {
                      n° {{ order.number }} · déjà remise.
                    }
                    @case ('refunded') {
                      n° {{ order.number }} · remboursée.
                    }
                    @case ('disputed') {
                      n° {{ order.number }} · paiement contesté par le client.
                    }
                    @case ('forfeited') {
                      n° {{ order.number }} · remboursée à la fermeture du stand.
                    }
                    @default {
                      n° {{ order.number }} · remise
                    }
                  }
                </h3>
                @switch (answer.outcome()) {
                  @case ('collected') {}
                  @case ('already-collected') {
                    <p class="font-bold text-ink">Vérifier avec le client.</p>
                  }
                  @default {
                    <p class="font-bold text-danger">Ne pas remettre.</p>
                  }
                }
                <ul class="text-ink">
                  @for (line of order.lines; track $index) {
                    <li>{{ line.quantity }} × {{ line.name }}</li>
                  }
                </ul>
              </article>
            } @else {
              <p role="alert" class="text-danger">
                @switch (answer.outcome()) {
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
        </div>
        <output aria-label="Code saisi" class="block min-h-14 text-center text-5xl font-bold tracking-wider text-ink tabular-nums">{{ pairs() }}</output>
        <div class="mt-auto grid grid-cols-3 gap-3">
          @for (digit of digits; track digit) {
            <button type="button" class="quiet h-16 text-2xl" [disabled]="checking()" (click)="type(digit)">{{ digit }}</button>
          }
          <span></span>
          <button type="button" class="quiet h-16 text-2xl" [disabled]="checking()" (click)="type('0')">0</button>
          <button type="button" class="quiet h-16" [disabled]="checking()" (click)="erase()">Effacer</button>
        </div>
        }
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
    return this.typed() === null && entry?.code === this.sent() ? new AnsweredCode(entry) : undefined;
  });
  protected readonly checking = computed(() => this.typed() === null && this.sent() !== '' && this.entry()() === undefined);
  protected readonly orderToHandOver = computed(() => this.answer()?.orderToHandOver());
  private readonly shown = computed(() => this.typed() ?? (this.checking() || this.answer()?.keepsDigits() ? this.sent() : ''));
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

  protected leave(keypad: HTMLDialogElement): void {
    this.forget();
    keypad.close();
  }

  protected forget(): void {
    this.typed.set(null);
    this.sent.set('');
  }

  protected erase(): void {
    this.typed.set(this.shown().slice(0, -1));
  }
}
