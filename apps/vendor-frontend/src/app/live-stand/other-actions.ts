import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DismissOnOutsidePress } from '../core/dismiss-on-outside-press';
import { OrdersInHand } from '../orders/orders-in-hand';
import { OrdersInHandNotice } from '../orders/orders-in-hand-notice';

@Component({
  selector: 'mm-other-actions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DismissOnOutsidePress, OrdersInHandNotice, RouterLink],
  host: { class: 'contents' },
  template: `
    <div class="contents" mmDismissOnOutsidePress (dismissed)="open.set(false)">
      <button type="button" class="quiet size-10 shrink-0 p-0 text-xl" aria-label="Autres actions" [attr.aria-expanded]="open()" (click)="open.set(!open())">⋯</button>
      @if (open()) {
        <div class="absolute top-full right-4 z-30 w-80 divide-y divide-line rounded-card border border-line bg-surface px-4 shadow-frame">
          @if (offersDishes()) {
            <button type="button" class="row" (click)="showDishes()">
              <i class="fa-solid fa-ban" aria-hidden="true"></i>
              Plats épuisés
              @if (soldOutCount()) {
                <span class="count-badge ml-auto">{{ soldOutCount() }}</span>
              }
            </button>
            <a class="row" [routerLink]="editorLink()">
              <i class="fa-solid fa-pen" aria-hidden="true"></i>
              Modifier le menu
            </a>
          }
          @if (offersLateOpening()) {
            <button type="button" class="row" (click)="showLateOpening()">
              <i class="fa-solid fa-clock" aria-hidden="true"></i>
              Repousser le début des commandes
            </button>
          }
          <div>
            <button type="button" class="row" [disabled]="!ordersInHand().isClear()" [attr.aria-describedby]="ordersInHand().isClear() ? null : 'orders-in-hand'" (click)="closeStand.emit()">
              <i class="fa-solid fa-lock" aria-hidden="true"></i>
              {{ closeLabel() }}
            </button>
            @if (!ordersInHand().isClear()) {
              <mm-orders-in-hand-notice id="orders-in-hand" class="pb-4 pl-9" [orders]="ordersInHand()">Avant de fermer,</mm-orders-in-hand-notice>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    .row {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      gap: 1rem;
      width: 100%;
      min-height: 3.5rem;
      padding: 0;
      border-radius: 0;
      background: transparent;
      box-shadow: none;
      color: var(--color-ink);
      font-size: 1rem;
      font-weight: 700;
      text-align: left;
      text-decoration: none;
    }
    .row:disabled { color: var(--color-muted); opacity: 1; }
    .row > i { width: 1.25rem; text-align: center; }
  `,
})
export class OtherActions {
  readonly closeLabel = input.required<string>();
  readonly ordersInHand = input.required<OrdersInHand>();
  readonly offersDishes = input(false);
  readonly offersLateOpening = input(false);
  readonly soldOutCount = input(0);
  readonly editorLink = input.required<readonly string[]>();
  readonly openDishes = output<void>();
  readonly closeStand = output<void>();
  readonly openLateOpening = output<void>();

  protected readonly open = signal(false);

  protected showLateOpening(): void {
    this.open.set(false);
    this.openLateOpening.emit();
  }

  protected showDishes(): void {
    this.open.set(false);
    this.openDishes.emit();
  }
}
