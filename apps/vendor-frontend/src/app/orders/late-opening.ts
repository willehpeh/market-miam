import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { formatTime } from '../core/french-date';
import { OrdersFacade } from './orders.facade';
import { PauseLength } from './pause-length';

@Component({
  selector: 'mm-late-opening',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #sheet aria-labelledby="late-opening-heading" class="mx-auto mt-auto mb-0 w-full max-w-xl rounded-t-3xl bg-surface backdrop:bg-ink/40 lg:my-auto lg:rounded-3xl">
      <div class="flex flex-col gap-4 p-5 pb-8">
        <h2 id="late-opening-heading" class="text-2xl leading-8 text-ink">Repousser le début des commandes</h2>
        <p class="text-ink-soft">Le marché ouvre à {{ marketOpening() }}, mais votre vitrine reste fermée aux commandes jusqu’au moment choisi.</p>
        <div class="space-y-2">
          <div class="choice flex-wrap">
            <label class="flex grow items-center gap-3">
              <input type="radio" name="late-opening" class="size-5" [checked]="!byHand()" aria-describedby="late-opening-delay" (change)="byHand.set(false)" />
              Commandes à partir de
            </label>
            <div class="flex items-center gap-2">
              <button type="button" class="quiet size-11 p-0" aria-label="Cinq minutes de moins" [disabled]="delay().isShortest()" (click)="chosen.set(delay().shorter().minutes())">–</button>
              <output class="w-16 text-center font-bold tabular-nums">{{ delay().resumesAt() }}</output>
              <button type="button" class="quiet size-11 p-0" aria-label="Cinq minutes de plus" [disabled]="delay().lastsToTheEnd()" (click)="chosen.set(delay().longer().minutes())">+</button>
            </div>
            <p id="late-opening-delay" class="basis-full pl-8 text-sm text-ink-soft">{{ delay().minutes() }} min après l’ouverture du marché</p>
          </div>
          <label class="choice">
            <input type="radio" name="late-opening" [checked]="byHand()" (change)="byHand.set(true)" />
            Ouverture manuelle
          </label>
        </div>
        @if (alreadySet()) {
          <button type="button" class="quiet w-full text-base" (click)="restoreNormalTime(); sheet.close()">Rétablir l’heure normale</button>
        }
        <div class="grid grid-cols-[1fr_2fr] gap-2">
          <button type="button" class="quiet text-base" (click)="sheet.close()">Annuler</button>
          <button type="button" (click)="confirm(); sheet.close()">Confirmer</button>
        </div>
      </div>
    </dialog>
  `,
})
export class LateOpening {
  private readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();
  readonly marketOpensAt = input.required<string>();
  readonly marketEndsAt = input<string>();
  readonly alreadySet = input(false);

  private readonly sheet = viewChild.required<ElementRef<HTMLDialogElement>>('sheet');
  protected readonly chosen = signal(PauseLength.OFFERED_FIRST);
  protected readonly byHand = signal(false);

  protected readonly marketOpening = computed(() => formatTime(this.marketOpensAt()));
  protected readonly delay = computed(() => new PauseLength(this.chosen(), this.marketOpensAt(), this.marketEndsAt()));

  protected confirm(): void {
    this.orders.pauseOnlineOrders(this.marketId(), this.byHand() ? undefined : this.delay().minutes());
  }

  protected restoreNormalTime(): void {
    this.orders.resumeOnlineOrders(this.marketId());
  }

  open(): void {
    this.sheet().nativeElement.showModal();
  }
}
