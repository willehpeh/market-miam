import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Now } from '../core/now';
import { OrdersFacade } from './orders.facade';
import { PauseLength } from './pause-length';

type PauseEnd = 'timed' | 'resumed' | 'day-end';

@Component({
  selector: 'mm-pause-orders',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="quiet shrink-0 px-3 py-2 text-sm" (click)="sheet.showModal()">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true">
        <path d="M9 5v14M15 5v14" />
      </svg>
      Pause
    </button>
    <dialog #sheet aria-labelledby="pause-heading" class="mx-auto mt-auto mb-0 w-full max-w-xl rounded-t-3xl bg-surface backdrop:bg-ink/40 lg:my-auto lg:rounded-3xl">
      <div class="flex flex-col gap-4 p-5 pb-8">
        <h2 id="pause-heading" class="text-2xl leading-8 text-ink">Mettre les commandes en pause</h2>
        <p class="text-ink-soft">Votre vitrine reste en ligne, mais personne ne peut commander. Les commandes déjà reçues restent à traiter.</p>
        <div class="space-y-2">
          <div class="choice flex-wrap">
            <label class="flex grow items-center gap-3">
              <input type="radio" name="pause-length" class="size-5" [checked]="chosenEnd() === 'timed'" aria-describedby="pause-resumes" (change)="chosenEnd.set('timed')" />
              Pendant
            </label>
            <div class="flex items-center gap-2">
              <button type="button" class="quiet size-11 p-0" aria-label="Cinq minutes de moins" [disabled]="length().isShortest()" (click)="shorten()">–</button>
              <output class="w-16 text-center font-bold tabular-nums">{{ length().minutes() }} min</output>
              <button type="button" class="quiet size-11 p-0" aria-label="Cinq minutes de plus" [disabled]="length().lastsToTheEnd()" (click)="lengthen()">+</button>
            </div>
            <p id="pause-resumes" class="basis-full pl-8 text-sm text-ink-soft">
              @if (length().lastsToTheEnd()) {
                reprise à la fin du marché
              } @else {
                reprise automatique à {{ length().resumesAt() }}
              }
            </p>
          </div>
          <label class="choice">
            <input type="radio" name="pause-length" [checked]="chosenEnd() === 'resumed'" (change)="chosenEnd.set('resumed')" />
            Reprise manuelle
          </label>
          <div class="choice flex-wrap">
            <label class="flex grow items-center gap-3">
              <input type="radio" name="pause-length" class="size-5" [checked]="chosenEnd() === 'day-end'" aria-describedby="pause-ends-orders" (change)="chosenEnd.set('day-end')" />
              Jusqu’à la fin du marché
            </label>
            <p id="pause-ends-orders" class="basis-full pl-8 text-sm text-ink-soft">fin des commandes pour aujourd’hui</p>
          </div>
        </div>
        <div class="grid grid-cols-[1fr_2fr] gap-2">
          <button type="button" class="quiet text-base" (click)="sheet.close()">Annuler</button>
          <button type="button" (click)="pause(); sheet.close()">Mettre en pause</button>
        </div>
      </div>
    </dialog>
  `,
})
export class PauseOrders {
  private readonly now = inject(Now);
  private readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();
  readonly marketEndsAt = input<string>();

  private readonly chosen = signal(PauseLength.OFFERED_FIRST);
  protected readonly chosenEnd = signal<PauseEnd>('timed');

  protected readonly length = computed(() => new PauseLength(this.chosen(), this.now.time()(), this.marketEndsAt()));

  private readonly sending: Record<PauseEnd, () => void> = {
    timed: () => this.orders.pauseOnlineOrders(this.marketId(), this.length().minutes()),
    resumed: () => this.orders.pauseOnlineOrders(this.marketId()),
    'day-end': () => this.orders.pauseOnlineOrdersUntilDayEnd(this.marketId()),
  };

  protected pause(): void {
    this.sending[this.chosenEnd()]();
  }

  protected shorten(): void {
    this.chosen.set(this.length().shorter().minutes());
  }

  protected lengthen(): void {
    this.chosen.set(this.length().longer().minutes());
  }
}
