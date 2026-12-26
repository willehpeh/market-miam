import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, viewChild } from '@angular/core';
import { ListedOrder } from './listed-order';
import { OrdersFacade } from './orders.facade';

@Component({
  selector: 'mm-hand-over-confirmation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #confirmation
      [attr.aria-labelledby]="headingId()"
      class="mx-auto mt-auto mb-0 w-full max-w-xl rounded-t-3xl bg-surface backdrop:bg-ink/40 lg:my-auto lg:rounded-3xl"
    >
      <div class="flex flex-col gap-4 p-5 pb-8">
        <h2 [id]="headingId()" class="text-2xl leading-8 text-ink">Remettre la n° {{ order().number() }} sans code ?</h2>
        <ul class="text-lg text-ink">
          @for (line of order().lines(); track $index) {
            <li>{{ line.quantity }} × {{ line.name }}</li>
          }
        </ul>
        <p class="text-ink-soft">Le client en est prévenu par email.</p>
        <div class="grid grid-cols-[1fr_2fr] gap-2">
          <button type="button" class="quiet text-base" (click)="confirmation.close()">Annuler</button>
          <button type="button" (click)="orders.handOverWithoutCode(marketId(), order().orderId())">Remettre sans code</button>
        </div>
      </div>
    </dialog>
  `,
})
export class HandOverConfirmation {
  protected readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();
  readonly order = input.required<ListedOrder>();

  private readonly confirmation = viewChild.required<ElementRef<HTMLDialogElement>>('confirmation');
  protected readonly headingId = computed(() => `hand-over-${this.order().orderId()}`);

  ask(): void {
    this.confirmation().nativeElement.showModal();
  }
}
