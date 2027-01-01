import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { ListedOrder } from './listed-order';
import { OrdersFacade } from './orders.facade';
import { MarkRanOut } from './mark-ran-out';
import { RanOutLines } from './ran-out-lines';
import { RanOutSelection } from './ran-out-selection';

const MILLISECONDS_BEFORE_ITS_BUTTONS_ANSWER = 350;

@Component({
  selector: 'mm-incoming-request',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MarkRanOut, RanOutLines],
  host: {
    role: 'dialog',
    'aria-labelledby': 'incoming-request-heading',
    class: 'block w-[min(34rem,90%)] overflow-hidden rounded-3xl bg-surface shadow-frame',
  },
  styles: `
    @keyframes request-arrives {
      from { transform: translate(-45%, 12%) rotate(-5deg); opacity: 0; }
      to { transform: none; opacity: 1; }
    }
    @keyframes request-fades-in {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    :host { animation: request-arrives 320ms ease-out; }
    @media (prefers-reduced-motion: reduce) {
      :host { animation: request-fades-in 200ms ease-out; }
    }
  `,
  template: `
    <div class="flex items-center justify-between gap-4 bg-warn-soft px-6 py-3 text-sm font-bold tracking-wide text-ink uppercase">
      <span id="incoming-request-heading">Nouvelle demande@if (waiting() > 1) { · {{ place() }} sur {{ waiting() }}}</span>
      <span>Encore {{ minutesLeft() }} min</span>
    </div>
    <div class="flex flex-col gap-4 p-6">
      <h3 class="text-4xl leading-10 font-bold text-ink">
        n° {{ order().number() }}
        @if (order().customerName(); as name) {
          · {{ name }}
        }
      </h3>
      @if (selection(); as ranOut) {
        <mm-ran-out-lines class="text-2xl leading-8" [selection]="ranOut" />
      } @else {
        <ul class="divide-y divide-line text-2xl leading-8 text-ink">
          @for (line of order().lines(); track $index) {
            <li class="flex gap-3 py-2"><b class="w-12 shrink-0 text-brand">{{ line.quantity }} ×</b> <span>{{ line.name }}</span></li>
          }
        </ul>
      }
      <p class="flex justify-between text-xl font-bold text-ink"><span>Total</span> <span>{{ order().total().label() }}</span></p>
      @if (order().failedToSend()) {
        <p role="alert" class="text-danger">La réponse n’a pas pu être envoyée. Réessayez.</p>
      }
      @if (selection(); as ranOut) {
        <mm-mark-ran-out [marketId]="marketId()" [selection]="ranOut" (closed)="selection.set(undefined)" />
      } @else {
        <div class="grid grid-cols-[1fr_2fr] gap-3">
          <button type="button" class="quiet h-16 text-lg" [disabled]="!answers()" (click)="selection.set(ranOutAmongItsLines())">Plat épuisé</button>
          <button type="button" class="h-16 text-xl" [disabled]="!answers()" (click)="orders.accept(marketId(), order().orderId())">Accepter</button>
        </div>
        <button type="button" class="mx-auto min-h-11 bg-transparent px-4 text-base font-normal text-ink-soft shadow-none hover:bg-surface-sunk" (click)="later.emit()">Plus tard</button>
      }
    </div>
  `,
})
export class IncomingRequest {
  protected readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();
  readonly order = input.required<ListedOrder>();
  readonly minutesLeft = input.required<number>();
  readonly place = input.required<number>();
  readonly waiting = input.required<number>();
  readonly later = output();

  protected readonly answers = signal(false);
  protected readonly selection = signal<RanOutSelection | undefined>(undefined);

  protected ranOutAmongItsLines(): RanOutSelection {
    return new RanOutSelection(this.order().lines());
  }

  constructor() {
    const read = setTimeout(() => this.answers.set(true), MILLISECONDS_BEFORE_ITS_BUTTONS_ANSWER);
    inject(DestroyRef).onDestroy(() => clearTimeout(read));
  }
}
