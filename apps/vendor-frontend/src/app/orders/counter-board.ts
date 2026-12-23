import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { ListedOrder } from './listed-order';
import { OrdersFacade } from './orders.facade';
import { OrderTicket } from './order-ticket';
import { DishTally } from './dish-tally';
import { IncomingRequest } from './incoming-request';
import { MinutesLeft } from './minutes-left';
import { OrderEnding } from './order-ending';
import { Now } from '../core/now';

@Component({
  selector: 'mm-counter-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IncomingRequest, MinutesLeft, OrderEnding, OrderTicket],
  host: { class: 'relative flex min-h-0 grow' },
  template: `
    <aside class="flex w-[26%] shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-surface p-5">
      <section aria-labelledby="requests-heading">
        <h2 id="requests-heading" class="text-sm font-bold tracking-wide text-muted uppercase">Demandes · {{ requests().length }}</h2>
        <ul class="-mx-5 mt-2">
          @for (order of fallenRequests(); track order.orderId()) {
            <li role="alert" class="flex items-center gap-3 border-l-4 border-danger bg-danger-soft px-5 py-2 text-danger">
              <span class="w-10 shrink-0 text-2xl font-bold tabular-nums">{{ order.number() }}</span>
              <span class="min-w-0 grow text-sm"><b class="block text-lg">{{ order.customerName() }}</b> <mm-order-ending [order]="order" /></span>
              <button type="button" class="quiet px-4 text-danger" (click)="orders.dismiss(order.orderId())">Vu</button>
            </li>
          }
          @for (order of answered(); track order.orderId()) {
            <li class="flex items-center gap-3 px-5 py-2">
              <span class="w-10 shrink-0 text-2xl font-bold text-ink tabular-nums">{{ order.number() }}</span>
              <span class="grow font-bold text-ink">{{ order.holdsAnAccept() ? 'Acceptée' : 'Refusée' }}</span>
              <button type="button" class="quiet" (click)="orders.takeBack(order.orderId())">Annuler</button>
            </li>
          }
          @for (order of requests(); track order.orderId()) {
            <li>
              <button
                type="button"
                class="flex min-h-16 w-full items-center gap-3 rounded-none bg-transparent px-5 py-2 text-left font-normal text-ink"
                [attr.aria-label]="'Demande n° ' + order.number() + ', ' + order.minutesToAnswerAt(now()) + ' min pour répondre'"
                (click)="show(order)"
              >
                <span class="w-10 shrink-0 text-2xl font-bold tabular-nums">{{ order.number() }}</span>
                <span class="min-w-0 grow">
                  <span class="block truncate text-lg font-bold">{{ order.customerName() }}</span>
                  <span class="block text-sm text-ink-soft">{{ order.dishCount() }} {{ order.dishCount() > 1 ? 'plats' : 'plat' }} · {{ order.total().label() }}</span>
                </span>
                <mm-minutes-left [minutes]="order.minutesToAnswerAt(now())" />
              </button>
            </li>
          } @empty {
            @if (!answered().length) {
              <li class="px-5 py-2 text-sm text-ink-soft">Aucune en attente</li>
            }
          }
        </ul>
      </section>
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
      @if (handedOver().length) {
        <button type="button" class="mt-auto min-h-11 self-start bg-transparent p-0 text-sm font-bold tracking-wide text-muted uppercase" (click)="openHandedOver(handedOverOrders)">
          Remises · {{ handedOver().length }} ›
        </button>
      }
      <dialog #handedOverOrders aria-labelledby="handed-over-heading" (close)="handedOverOpen.set(false)" class="m-auto max-h-[calc(100dvh-4rem)] w-full max-w-xl rounded-3xl bg-surface backdrop:bg-ink/40">
        <div class="flex flex-col gap-4 p-5">
          <div class="flex items-center justify-between">
            <h2 id="handed-over-heading" class="text-xl font-bold text-ink">Remises · {{ handedOver().length }}</h2>
            <button type="button" class="quiet" (click)="closeHandedOver(handedOverOrders)">Fermer</button>
          </div>
          @for (order of handedOver(); track order.orderId()) {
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
    </aside>
    @for (order of incoming(); track order.orderId()) {
      <div class="absolute inset-0 z-10 grid place-items-center bg-ink/40">
        <mm-incoming-request
          [marketId]="marketId()"
          [order]="order"
          [minutesLeft]="order.minutesToAnswerAt(now())"
          [place]="requests().indexOf(order) + 1"
          [waiting]="requests().length"
          (later)="answerLater(order)"
        />
      </div>
    }
    <div class="flex min-w-0 grow flex-col gap-6 overflow-y-auto p-6">
      <section aria-labelledby="to-prepare-heading">
        <h2 id="to-prepare-heading" class="text-sm font-bold tracking-wide text-muted uppercase">À préparer · {{ toPrepare().length }}</h2>
        <div class="mt-3 grid grid-cols-2 items-start gap-4 min-[1180px]:grid-cols-3">
          @for (order of tickets(); track order.orderId()) {
            <mm-order-ticket [marketId]="marketId()" [order]="order" (ready)="markReady(order)" />
          }
        </div>
        @if (!onTheBoard().length) {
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
  protected readonly orders = inject(OrdersFacade);
  protected readonly now = inject(Now).time();

  readonly marketId = input.required<string>();
  readonly busy = input(false);

  private readonly markedReady = signal<string[]>([]);
  private readonly today = computed(() => this.orders.today(this.marketId()));
  private readonly listedOrders = computed(() => this.today()().map((order) => new ListedOrder(order)));
  protected readonly onTheBoard = computed(() =>
    this.listedOrders()
      .filter((order) => order.awaitsHandOver() || order.fellThroughOnceAccepted())
      .sort((order, other) => order.oldestAcceptedFirst(other)),
  );
  protected readonly readyOrders = computed(() => this.onTheBoard().filter((order) => order.awaitsHandOver() && this.isReady(order)));
  protected readonly tickets = computed(() => this.onTheBoard().filter((order) => !this.readyOrders().includes(order)));
  protected readonly toPrepare = computed(() => this.tickets().filter((order) => order.awaitsHandOver()));
  protected readonly leftToPrepare = computed(() => DishTally.of(this.toPrepare()));
  protected readonly fallenRequests = computed(() => this.listedOrders().filter((order) => order.fellThroughUnanswered()));

  protected readonly requests = computed(() =>
    this.listedOrders()
      .filter((order) => order.isToAnswer())
      .sort((order, other) => order.oldestFirst(other)),
  );
  protected readonly answered = computed(() => this.listedOrders().filter((order) => order.isHeld()));
  private readonly leftForLater = signal<string[]>([]);
  private readonly askedFor = signal<string | undefined>(undefined);
  protected readonly incoming = computed(() => {
    const shown = this.requests().find((order) => order.orderId() === this.askedFor()) ?? this.requests().find((order) => !this.leftForLater().includes(order.orderId()));
    return shown && !this.busy() && !this.handedOverOpen() ? [shown] : [];
  });
  protected readonly handedOver = computed(() =>
    this.listedOrders()
      .filter((order) => order.wasCollected())
      .sort((order, other) => order.newestHandedOverFirst(other)),
  );
  protected readonly handedOverOpen = signal(false);

  protected openHandedOver(handedOverOrders: HTMLDialogElement): void {
    handedOverOrders.showModal();
    this.handedOverOpen.set(true);
  }

  protected closeHandedOver(handedOverOrders: HTMLDialogElement): void {
    handedOverOrders.close();
    this.handedOverOpen.set(false);
  }

  protected show(order: ListedOrder): void {
    this.askedFor.set(order.orderId());
  }

  protected answerLater(order: ListedOrder): void {
    this.leftForLater.update((later) => [...later, order.orderId()]);
    this.askedFor.set(undefined);
  }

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
