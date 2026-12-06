import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, signal, viewChildren } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, filter, fromEvent, Observable, switchMap } from 'rxjs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Card } from '../../core/card';
import { Spinner } from '../../core/spinner';
import { CatalogueFacade } from '../../catalogue/catalogue.facade';
import { MarketDayFacade } from '../market-day.facade';
import { ClosedNotice } from '../closed-notice';
import { ReopenStand } from '../reopen-stand';
import { Dish } from '../../catalogue/dish';
import { PaymentAccountFacade } from '../../payment-account/payment-account.facade';
import { OrdersFacade } from '../../orders/orders.facade';
import { TodaysOrders } from '../../orders/todays-orders';
import { OrderChanges } from '../../orders/order-changes';
import { DayPhaseLabel } from './day-phase-label';

@Component({
  selector: 'mm-live-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, ClosedNotice, DayPhaseLabel, ReopenStand, RouterLink, Spinner, TodaysOrders],
  template: `
    @if (loading()) {
      <mm-card back="/dashboard">
        <div class="mx-auto grid h-32 place-items-center">
          <mm-spinner label="Chargement du marché…" />
        </div>
      </mm-card>
    } @else if (failed()) {
      <mm-card back="/dashboard">
        <p class="text-sm text-ink-soft">Le marché n'a pas pu être chargé.</p>
        <button type="button" class="mt-4" (click)="retry()">Réessayer</button>
      </mm-card>
    } @else if (day(); as marketDay) {
      <div class="-mx-6 -mt-3 bg-surface" [class]="hasTabs() ? '' : 'border-b border-line'">
        <header class="mx-auto flex max-w-4xl items-center gap-2 py-3 pr-4 pl-2">
          <a routerLink="/dashboard" class="icon-btn grid size-11 shrink-0 place-items-center" aria-label="Retour au tableau de bord">
            <svg width="18" height="18" viewBox="0 0 320 512" fill="currentColor" aria-hidden="true">
              <path d="M9.4 233.4c-12.5 12.5-12.5 32.8 0 45.3l192 192c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L77.3 256 246.6 86.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-192 192z" />
            </svg>
          </a>
          <h1 class="min-w-0 grow">
            <span class="block text-lg leading-6 font-bold text-ink">{{ marketDay.marketName() }}</span>
            <span class="block text-sm leading-5 font-normal text-ink-soft">{{ marketDay.label() }} · {{ marketDay.hours() }}<mm-day-phase-label [phase]="marketDay.phase()" /></span>
          </h1>
        </header>
        @if (hasTabs()) {
          <div role="tablist" class="tabs mx-auto max-w-4xl px-4">
            <button
              type="button"
              role="tab"
              id="orders-tab"
              aria-controls="orders-panel"
              [attr.aria-selected]="!dishesOpen()"
              (click)="openOrders()"
            >
              Commandes
              @if (newOrderCount()) {
                <span class="count-badge">{{ newOrderCount() }}</span>
              }
            </button>
            <button
              type="button"
              role="tab"
              id="dishes-tab"
              aria-controls="dishes-panel"
              [attr.aria-selected]="dishesOpen()"
              (click)="openDishes()"
            >
              Plats
            </button>
          </div>
        }
      </div>

      <div class="mx-auto max-w-4xl py-3">
        @if (hasTabs() && !dishesOpen()) {
          <div role="tabpanel" id="orders-panel" aria-labelledby="orders-tab">
            @if (ordersUnread()) {
              <p role="alert" class="text-sm text-ink-soft">Les commandes n'ont pas pu être chargées.</p>
            }
            <mm-todays-orders [orders]="todaysOrders()" />
          </div>
        }

        @if (marketDay.isClosed()) {
          <mm-closed-notice />
        }

        <!-- One fast tap on a full-width row; the row moving into the épuisé group is the
             receipt — no toast, no confirm (decision 7). A closed stand sinks the rows onto
             the canvas and drops their border — the raised card is what says *tappable*, so
             that is what goes, not the legibility. Decision 48 keeps them as rows, split into
             the same two groups — and decision 70 left them there when the bilan took its
             own route, so nothing but availability has ever landed on them. -->
        @if (showsDishes()) {
          <div id="dishes-panel" [attr.role]="hasTabs() ? 'tabpanel' : null" [attr.aria-labelledby]="hasTabs() ? 'dishes-tab' : null">
            <ul class="mt-6 space-y-2">
              @for (item of active(); track item.itemId()) {
                <li>
                  <button
                    #row
                    type="button"
                    class="w-full rounded-card border p-3 text-left font-bold text-ink disabled:opacity-100"
                    [class]="marketDay.hasEnded() ? 'border-transparent bg-canvas' : 'border-line bg-surface'"
                    [attr.data-item]="item.itemId()"
                    [disabled]="marketDay.hasEnded()"
                    (click)="markSoldOut(item)"
                  >
                    {{ item.name() }}
                  </button>
                </li>
              }
            </ul>

            @if (epuises().length) {
              <section class="mt-8" aria-labelledby="epuises-heading">
                <h2 id="epuises-heading" class="text-sm font-bold uppercase tracking-wide text-muted">Épuisés</h2>
                <ul class="mt-3 space-y-2">
                  @for (item of epuises(); track item.itemId()) {
                    <li>
                      <button
                        #row
                        type="button"
                        class="w-full rounded-card border p-3 text-left font-bold text-muted disabled:opacity-100"
                        [class]="marketDay.hasEnded() ? 'border-transparent bg-canvas' : 'border-line bg-surface-sunk'"
                        [attr.data-item]="item.itemId()"
                        [disabled]="marketDay.hasEnded()"
                        (click)="markAvailable(item)"
                      >
                        {{ item.name() }}
                      </button>
                    </li>
                  }
                </ul>
              </section>
            }
          </div>
        }

        <!-- Decision 38: no confirm dialog. The protection is the placement — the foot of
             the page, furthest from the rows tapped all morning. -->
        <!-- Decision 10: discreet, because the rows are what this screen is for — but the
             editor stays open all market, since a vendor who brought one more tray must
             be able to say so. It closes with the market (decision 63): an edit at 15h
             rewrites the set 2b is about to ask the vendor to judge. The screen declines
             it, the domain still accepts it — same split as the rows above. -->
        @if (!marketDay.hasEnded()) {
          <a [routerLink]="editorLink" class="mt-8 block text-center text-sm font-bold text-brand no-underline">
            Modifier le menu
          </a>
        }

        <!-- Decision 52: one slot, one verb, flipping at startTime. Keyed to the phase
             alone rather than to broadcasting: the banner above claims something about a menu,
             this offers to call the day off, which needs none. -->
        <!-- Decision 60: an ended day has no close verb, because ADR 0049 defines a close
             as an early endTime and the clock already ran out; and no Rouvrir, because
             decision 50 refuses one past endTime and the failure path is a silent
             snap-back. What lands here is the bilan's door, below. -->
        @if (!marketDay.isAfterHours()) {
          @if (marketDay.isClosed()) {
            <mm-reopen-stand (reopen)="reopenStand()" />
          } @else {
            <button type="button" class="quiet mt-8 flex w-full max-w-xs mx-auto justify-center" (click)="closeStand()">
              @if (marketDay.isTrading()) {
                Fermer le stand
              } @else {
                Je ne peux pas venir aujourd'hui
              }
            </button>
          }
        }

        <!-- Decision 70: reckoning is its own route, so the foot carries a door rather
             than a tenth state on this screen. Below the close verb, not above it, so
             Rouvrir keeps standing exactly where Fermer stood (decision 38) — and on an
             ended day it is the only thing here. Nearly the flag the rows read, except for
             the day called off before it opened: inert like any closed stand, but never
             traded, so there is nothing to look back on (decision 75). -->
        @if (marketDay.canBeJudged()) {
          <a [routerLink]="bilanLink" class="btn-link mt-8 flex w-full max-w-xs mx-auto">Faire le bilan</a>
        }

        <p aria-live="polite" class="sr-only">{{ note() }}</p>
      </div>
    } @else {
      <mm-card back="/dashboard">
        <!-- Decision 41: the commands this screen fires are refused for any day but
             today, so the screen declines the same thing — no route guard. -->
        <p class="text-sm text-ink-soft">Ce marché n'a pas lieu aujourd'hui.</p>
        <a routerLink="/dashboard" class="mt-4 inline-block font-bold text-brand no-underline">
          Retour au tableau de bord
        </a>
      </mm-card>
    }
  `,
})
export class LiveScreen {
  private readonly marketDays = inject(MarketDayFacade);
  private readonly catalogue = inject(CatalogueFacade);
  private readonly paymentAccount = inject(PaymentAccountFacade);
  private readonly orders = inject(OrdersFacade);
  private readonly orderChanges = inject(OrderChanges);
  private readonly route = inject(ActivatedRoute);

  readonly dishesOpen = signal(false);

  readonly marketId = this.route.snapshot.paramMap.get('marketId') ?? '';
  protected readonly todaysOrders = this.orders.today(this.marketId);
  protected readonly ordersUnread = this.orders.failed(this.marketId);
  readonly date = this.route.snapshot.paramMap.get('date') ?? '';

  readonly editorLink = ['/dashboard/market', this.marketId, this.date, 'menu'];
  readonly bilanLink = ['/dashboard/market', this.marketId, this.date, 'bilan'];

  // The slot's own state, not the list's: *not fetched yet* has to outrank the guard
  // branch, or the screen says "pas aujourd'hui" for one frame on every entry.
  readonly loading = computed(() => this.marketDays.day().status === 'loading' || this.catalogue.loading());

  readonly failed = computed(() => this.marketDays.day().status === 'failed' || this.catalogue.failed());

  private readonly occurrence = computed(() => {
    const slot = this.marketDays.day();
    return slot.status === 'found' ? slot.day : undefined;
  });

  // Only today: the commands this screen fires are refused for any other day.
  readonly day = computed(() => (this.occurrence()?.isToday() ? this.occurrence() : undefined));

  readonly hasTabs = computed(() => this.paymentAccount.canTakePayments() && !this.day()?.hasEnded());
  private readonly takesOrdersNow = computed(() => this.paymentAccount.canTakePayments() && (this.day()?.isOpenForOrders() ?? false));
  readonly showsDishes = computed(() => !this.hasTabs() || this.dishesOpen());

  readonly newOrderCount = computed(() => this.todaysOrders().length);

  // The rows are the day's menu, not the catalogue: what the vendor brought.
  private readonly planned = computed(() => this.occurrence()?.menuOf(this.catalogue.items()) ?? []);

  readonly active = computed(() => this.planned().filter((item) => !this.isSoldOut(item)));
  readonly epuises = computed(() => this.planned().filter((item) => this.isSoldOut(item)));

  readonly note = signal('');

  // Both row lists in one query, in DOM order — how a moved row is found again after the
  // render that moved it.
  private readonly rows = viewChildren<ElementRef<HTMLButtonElement>>('row');
  private readonly injector = inject(Injector);

  constructor() {
    this.reask();
    this.catalogue.load();
    this.paymentAccount.load();
    this.readTodaysOrders();
    toObservable(this.takesOrdersNow)
      .pipe(
        switchMap((takesOrders) => (takesOrders ? this.orderChanges.changes() : EMPTY)),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.readTodaysOrders());
    this.phoneComingBackToTheScreen()
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.reask();
        this.readTodaysOrders();
        this.openOrders();
      });
  }

  private phoneComingBackToTheScreen(): Observable<Event> {
    return fromEvent(document, 'visibilitychange').pipe(filter(() => document.visibilityState === 'visible'));
  }

  protected openOrders(): void {
    this.dishesOpen.set(false);
  }

  protected openDishes(): void {
    this.dishesOpen.set(true);
  }

  private readTodaysOrders(): void {
    this.orders.load(this.marketId);
  }

  private isSoldOut(item: Dish): boolean {
    return this.occurrence()?.isSoldOut(item.itemId()) ?? false;
  }

  protected retry(): void {
    this.reask();
    this.catalogue.load();
  }

  private reask(): void {
    this.marketDays.loadDay(this.marketId, this.date);
  }

  closeStand(): void {
    this.marketDays.close(this.marketId, this.date);
  }

  reopenStand(): void {
    this.marketDays.reopen(this.marketId, this.date);
  }

  markSoldOut(item: Dish): void {
    this.marketDays.markSoldOut(this.marketId, this.date, item.itemId());
    this.moved(`${item.name()} épuisé`, item.itemId());
  }

  markAvailable(item: Dish): void {
    this.marketDays.markAvailable(this.marketId, this.date, item.itemId());
    this.moved(`${item.name()} disponible`, item.itemId());
  }

  // Decision 20: the tapped row's element is destroyed when it changes group, which
  // strands keyboard and switch-control focus — so focus follows the row once the
  // render that moved it has run. Focus is a DOM write, hence the write phase.
  private moved(note: string, itemId: string): void {
    this.note.set(note);
    afterNextRender(
      { write: () => this.rows().find((row) => row.nativeElement.dataset['item'] === itemId)?.nativeElement.focus() },
      { injector: this.injector },
    );
  }
}
