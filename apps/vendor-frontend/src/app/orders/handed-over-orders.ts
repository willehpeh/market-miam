import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { ListedOrder } from './listed-order';
import { HandedOverOrder } from './handed-over-order';

@Component({
  selector: 'mm-handed-over-orders',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HandedOverOrder],
  template: `
    <button
      type="button"
      class="min-h-11 self-start bg-transparent p-0 text-sm font-bold tracking-wide text-muted uppercase shadow-none hover:bg-transparent hover:text-ink"
      (click)="open()"
    >
      Remises · {{ orders().length }} ›
    </button>
    <dialog #list aria-labelledby="handed-over-heading" (close)="closed.emit()" class="m-auto max-h-[calc(100dvh-4rem)] w-full max-w-xl rounded-3xl bg-surface backdrop:bg-ink/40">
      <div class="flex flex-col gap-4 p-5">
        <div class="flex items-center justify-between">
          <h2 id="handed-over-heading" class="text-xl font-bold text-ink">Remises · {{ orders().length }}</h2>
          <button type="button" class="quiet text-base" (click)="close()">Fermer</button>
        </div>
        @for (order of orders(); track order.orderId()) {
          <mm-handed-over-order class="border-t border-line pt-3" [order]="order" />
        }
      </div>
    </dialog>
  `,
})
export class HandedOverOrders {
  readonly orders = input.required<ListedOrder[]>();
  readonly opened = output();
  readonly closed = output();

  private readonly list = viewChild.required<ElementRef<HTMLDialogElement>>('list');

  protected open(): void {
    this.list().nativeElement.showModal();
    this.opened.emit();
  }

  protected close(): void {
    this.list().nativeElement.close();
    this.closed.emit();
  }
}
