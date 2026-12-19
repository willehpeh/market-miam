import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MarketDay } from '../market-day';
import { Now } from '../../core/now';
import { MarketDayFacade } from '../market-day.facade';
import { PauseLength } from './pause-length';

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
    <dialog #sheet aria-labelledby="pause-heading" class="mx-auto mt-auto mb-0 w-full max-w-xl rounded-t-3xl bg-surface backdrop:bg-ink/40">
      <div class="flex flex-col gap-4 p-5 pb-8">
        <h2 id="pause-heading" class="text-2xl leading-8 text-ink">Mettre les commandes en pause</h2>
        <p class="text-ink-soft">Votre vitrine reste en ligne, mais personne ne peut commander. Les commandes déjà reçues restent à traiter.</p>
        <div class="space-y-2">
          <div class="choice flex-wrap">
            <label class="flex grow items-center gap-3">
              <input type="radio" name="pause-length" class="size-5" [checked]="!untilResumed()" aria-describedby="pause-resumes" (change)="untilResumed.set(false)" />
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
                reprise toute seule à {{ length().resumesAt() }}
              }
            </p>
          </div>
          <label class="choice">
            <input type="radio" name="pause-length" [checked]="untilResumed()" (change)="untilResumed.set(true)" />
            Jusqu’à ce que je reprenne
          </label>
        </div>
        <div class="grid grid-cols-[1fr_2fr] gap-2">
          <button type="button" class="quiet" (click)="sheet.close()">Annuler</button>
          <button type="button" (click)="pause(); sheet.close()">Mettre en pause</button>
        </div>
      </div>
    </dialog>
  `,
})
export class PauseOrders {
  private readonly now = inject(Now);
  private readonly marketDays = inject(MarketDayFacade);

  readonly day = input.required<MarketDay>();

  private readonly chosen = signal(PauseLength.OFFERED_FIRST);
  protected readonly untilResumed = signal(false);

  protected readonly length = computed(() => new PauseLength(this.chosen(), this.now.time()(), this.day().endsAt()));

  protected pause(): void {
    this.marketDays.pause(this.day().marketId(), this.day().date(), this.untilResumed() ? undefined : this.length().minutes());
  }

  protected shorten(): void {
    this.chosen.set(this.length().shorter().minutes());
  }

  protected lengthen(): void {
    this.chosen.set(this.length().longer().minutes());
  }
}
