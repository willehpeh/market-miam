import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { ListedOrder } from './listed-order';

@Component({
  selector: 'mm-handed-over-orders',
  changeDetection: ChangeDetectionStrategy.OnPush,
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
          <button type="button" class="quiet" (click)="close()">Fermer</button>
        </div>
        @for (order of orders(); track order.orderId()) {
          <article class="flex items-start gap-4 border-t border-line pt-3">
            <div class="min-w-0 grow">
              <h3 class="text-xl font-bold text-ink">
                n° {{ order.number() }}
                @if (order.customerName(); as name) {
                  · {{ name }}
                }
              </h3>
              <ul class="text-ink-soft">
                @for (line of order.lines(); track $index) {
                  <li>{{ line.quantity }} × {{ line.name }}</li>
                }
              </ul>
            </div>
            <div class="shrink-0 text-right">
              <p class="text-lg font-bold text-ink">{{ order.total().label() }}</p>
              <p class="text-sm text-muted">{{ order.collectedAt() }}</p>
              @if (order.wasCollectedWithoutCode()) {
                <p class="mt-1 rounded-pill bg-warn-soft px-3 py-1 text-sm font-bold text-warn">sans code</p>
              }
            </div>
          </article>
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
