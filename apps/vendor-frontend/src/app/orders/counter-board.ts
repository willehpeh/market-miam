import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { ListedOrder } from './listed-order';
import { OrdersFacade } from './orders.facade';
import { OrderTicket } from './order-ticket';
import { DishTally } from './dish-tally';

@Component({
  selector: 'mm-counter-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrderTicket],
  host: { class: 'flex min-h-0 grow' },
  template: `
    <aside class="flex w-[26%] shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-surface p-5">
      @if (!leftToPrepare().isEmpty()) {
        <section aria-labelledby="left-to-prepare-heading">
          <h2 id="left-to-prepare-heading" class="text-sm font-bold tracking-wide text-muted uppercase">Reste à préparer</h2>
          <ul class="mt-3 rounded-card bg-canvas p-3 text-lg leading-7 text-ink">
            @for (dish of leftToPrepare().mostAskedFirst(); track dish.name) {
              <li><b class="text-brand">{{ dish.quantity }} ×</b> {{ dish.name }}</li>
            }
          </ul>
        </section>
      }
    </aside>
    <div class="flex min-w-0 grow flex-col gap-6 overflow-y-auto p-6">
      <section aria-labelledby="to-prepare-heading">
        <h2 id="to-prepare-heading" class="text-sm font-bold tracking-wide text-muted uppercase">À préparer · {{ tickets().length }}</h2>
        <div class="mt-3 grid grid-cols-2 items-start gap-4 min-[1180px]:grid-cols-3">
          @for (order of tickets(); track order.orderId()) {
            <mm-order-ticket [marketId]="marketId()" [order]="order" (ready)="markReady(order)" />
          }
        </div>
        @if (!accepted().length) {
          <p role="status" class="py-24 text-center text-lg text-ink-soft">Le stand est ouvert. Les commandes acceptées s’affichent ici.</p>
        }
      </section>
      @if (readyOrders().length) {
        <section aria-labelledby="ready-heading" class="contents">
          <h2 id="ready-heading" class="sticky bottom-0 -mx-6 -mb-3 bg-canvas px-6 py-3 text-sm font-bold tracking-wide text-muted uppercase">
            Prêtes · {{ readyOrders().length }} · en attente du client
          </h2>
          <div class="flex flex-col gap-2">
            @for (order of readyOrders(); track order.orderId()) {
              <article class="flex items-center gap-4 rounded-card border-2 border-success bg-surface px-4 py-2">
                <span class="rounded-pill bg-success px-3 py-1 text-sm font-bold text-white">Prête ✓</span>
                <h3 class="shrink-0 text-xl font-bold text-ink">
                  n° {{ order.number() }}
                  @if (order.customerName(); as name) {
                    · {{ name }}
                  }
                </h3>
                <p class="min-w-0 grow truncate text-ink-soft">
                  @for (line of order.lines(); track $index) {
                    {{ line.quantity }} × {{ line.name }}{{ $last ? '' : ' · ' }}
                  }
                </p>
                @if (order.isPaid()) {
                  <span class="rounded-pill bg-success-soft px-3 py-1 text-sm font-bold text-success">Payée</span>
                } @else {
                  <span class="rounded-pill bg-surface-sunk px-3 py-1 text-sm font-bold text-muted">Paiement…</span>
                }
                <button type="button" class="min-h-11 bg-transparent p-0 font-bold text-ink-soft underline underline-offset-2" (click)="takeBack(order)">Annuler</button>
              </article>
            }
          </div>
        </section>
      }
    </div>
  `,
})
export class CounterBoard {
  private readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();

  private readonly markedReady = signal<string[]>([]);
  private readonly today = computed(() => this.orders.today(this.marketId()));
  private readonly listedOrders = computed(() => this.today()().map((order) => new ListedOrder(order)));
  protected readonly accepted = computed(() =>
    this.listedOrders()
      .filter((order) => order.awaitsHandOver())
      .sort((order, other) => order.oldestAcceptedFirst(other)),
  );
  protected readonly tickets = computed(() => this.accepted().filter((order) => !this.isReady(order)));
  protected readonly readyOrders = computed(() => this.accepted().filter((order) => this.isReady(order)));
  protected readonly leftToPrepare = computed(() => DishTally.of(this.tickets()));

  protected markReady(order: ListedOrder): void {
    this.markedReady.update((ready) => [...ready, order.orderId()]);
  }

  protected takeBack(order: ListedOrder): void {
    this.markedReady.update((ready) => ready.filter((orderId) => orderId !== order.orderId()));
  }

  private isReady(order: ListedOrder): boolean {
    return this.markedReady().includes(order.orderId());
  }
}
