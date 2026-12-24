import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, signal, viewChildren } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, fromEvent, Observable } from 'rxjs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Card } from '../core/card';
import { DismissOnOutsidePress } from '../core/dismiss-on-outside-press';
import { Spinner } from '../core/spinner';
import { CatalogueFacade } from '../catalogue/catalogue.facade';
import { MarketDayFacade } from '../market-days/market-day.facade';
import { ClosedNotice } from '../market-days/closed-notice';
import { ReopenStand } from '../market-days/reopen-stand';
import { Offering } from '../market-days/offering';
import { PaymentAccountFacade } from '../payment-account/payment-account.facade';
import { PaymentsBlocked } from '../payment-account/payments-blocked';
import { OrdersFacade } from '../orders/orders.facade';
import { TodaysOrders } from '../orders/todays-orders';
import { CodeKeypad } from '../orders/code-keypad';
import { OrdersInHand } from '../orders/orders-in-hand';
import { OrdersInHandNotice } from '../orders/orders-in-hand-notice';
import { DayPhaseLabel } from './day-phase-label';
import { Now } from '../core/now';
import { MarketDay } from '../market-days/market-day';
import { PauseOrders } from '../orders/pause-orders';
import { OrdersPaused } from '../orders/orders-paused';
import { OnlineOrdersPause } from '../orders/online-orders-pause';
import { OrderSoundConfig } from '../orders/order-sound-config';
import { CounterBoard } from '../orders/counter-board';
import { Viewport } from '../core/viewport';

@Component({
  selector: 'mm-live-screen',
  host: { '[class]': "onBoard() ? 'flex h-[calc(100dvh-1.5rem)] flex-col' : ''" },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, ClosedNotice, CodeKeypad, CounterBoard, DayPhaseLabel, DismissOnOutsidePress, OrderSoundConfig, OrdersInHandNotice, OrdersPaused, PauseOrders, PaymentsBlocked, ReopenStand, NgTemplateOutlet, RouterLink, Spinner, TodaysOrders],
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
    } @else if (today(); as marketDay) {
      <div class="-mx-6 -mt-3 bg-surface" [class]="showsTabs() ? '' : 'border-b border-line'">
        <header class="relative mx-auto flex items-center gap-2 py-3 pr-4 pl-2" [class]="onBoard() ? '' : 'max-w-4xl'">
          <a routerLink="/dashboard" class="icon-btn grid size-11 shrink-0 place-items-center" aria-label="Retour au tableau de bord">
            <svg width="18" height="18" viewBox="0 0 320 512" fill="currentColor" aria-hidden="true">
              <path d="M9.4 233.4c-12.5 12.5-12.5 32.8 0 45.3l192 192c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L77.3 256 246.6 86.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-192 192z" />
            </svg>
          </a>
          <h1 class="min-w-0 grow">
            <span class="block text-lg leading-6 font-bold text-ink" [class.truncate]="onBoard()">{{ marketDay.marketName() }}</span>
            <span class="block text-sm leading-5 font-normal text-ink-soft" [class.truncate]="onBoard()">{{ marketDay.label() }} · {{ marketDay.hours() }}<mm-day-phase-label [phase]="marketDay.phase()" /></span>
          </h1>
          @if (onBoard()) {
            <button type="button" class="quiet shrink-0 px-3 py-2 text-sm" [attr.aria-expanded]="dishesOpen()" (click)="dishesOpen.set(!dishesOpen())">
              Plats épuisés
              @if (epuises().length) {
                <span class="count-badge">{{ epuises().length }}</span>
              }
            </button>
            <mm-code-keypad class="shrink-0" [marketId]="marketId" [waiting]="newOrderCount()" (opened)="keypadOpen.set(true)" (closed)="keypadOpen.set(false)" />
          }
          @if (onBoard() && takesOrders()) {
            <mm-order-sound-config compact />
          }
          @if (offersPause()) {
            <mm-pause-orders [marketId]="marketDay.marketId()" [marketEndsAt]="marketDay.endsAt()" />
          }
          @if (onBoard()) {
            <div class="contents" mmDismissOnOutsidePress (dismissed)="otherActionsOpen.set(false)">
              <button type="button" class="quiet size-10 shrink-0 p-0 text-xl" aria-label="Autres actions" [attr.aria-expanded]="otherActionsOpen()" (click)="otherActionsOpen.set(!otherActionsOpen())">⋯</button>
              @if (otherActionsOpen()) {
                <div class="absolute top-full right-4 z-30 w-80 rounded-card border border-line bg-surface px-4 pb-4 shadow-frame">
                  <ng-container [ngTemplateOutlet]="closing" [ngTemplateOutletContext]="{ $implicit: marketDay }" />
                </div>
              }
            </div>
          }
        </header>
        @if (takesOrders() && !onBoard()) {
          <mm-order-sound-config />
        }
        @if (ordersPaused()) {
          <mm-orders-paused [marketId]="marketDay.marketId()" />
        }
        @if (paymentsBlocked()) {
          <mm-payments-blocked />
        }
        @if (showsTabs()) {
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

      @if (onBoard()) {
        <div class="relative -mx-6 -mb-3 flex min-h-0 grow">
          <mm-counter-board [marketId]="marketId" [busy]="keypadOpen() || dishesOpen()" />
          @if (ordersUnread()) {
            <p role="alert" class="absolute inset-x-0 top-0 bg-danger-soft px-6 py-2 text-sm text-danger">Les commandes n'ont pas pu être chargées.</p>
          }
          @if (dishesOpen()) {
            <div class="absolute inset-0 z-20 bg-ink/40"></div>
            <aside role="dialog" aria-labelledby="dishes-heading" class="absolute inset-y-0 right-0 z-20 flex w-88 flex-col overflow-y-auto bg-surface p-5 shadow-frame">
              <div class="flex items-center justify-between">
                <h2 id="dishes-heading" class="text-xl font-bold text-ink">Plats</h2>
                <button type="button" class="quiet" (click)="openOrders()">Fermer</button>
              </div>
              <ng-container [ngTemplateOutlet]="dishes" [ngTemplateOutletContext]="{ $implicit: marketDay }" />
            </aside>
          }
          <p aria-live="polite" class="sr-only">{{ note() }}</p>
        </div>
      } @else {
        <div class="mx-auto max-w-4xl py-3">
          @if (showsTabs() && !dishesOpen()) {
            <div role="tabpanel" id="orders-panel" aria-labelledby="orders-tab">
              @if (ordersUnread()) {
                <p role="alert" class="text-sm text-ink-soft">Les commandes n'ont pas pu être chargées.</p>
              }
              <mm-todays-orders [marketId]="marketId" />
              <mm-code-keypad class="sticky bottom-4 mt-6 block" [marketId]="marketId" />
            </div>
          }

          @if (marketDay.isClosed()) {
            <mm-closed-notice />
          }

          <ng-container [ngTemplateOutlet]="dishes" [ngTemplateOutletContext]="{ $implicit: marketDay }" />
          <ng-container [ngTemplateOutlet]="closing" [ngTemplateOutletContext]="{ $implicit: marketDay }" />

          <p aria-live="polite" class="sr-only">{{ note() }}</p>
        </div>
      }

      <ng-template #dishes let-marketDay>
        @if (showsDishes()) {
          <div id="dishes-panel" [attr.role]="hasTabs() ? 'tabpanel' : null" [attr.aria-labelledby]="hasTabs() ? 'dishes-tab' : null">
            @if (!marketDay.hasEnded()) {
              <p class="mt-4 text-base text-ink-soft">Touchez un plat pour le retirer de la vente, ou l’y remettre.</p>
            }
            <ul class="mt-6 space-y-2">
              @for (item of active(); track item.key()) {
                <li>
                  <button
                    #row
                    type="button"
                    class="w-full rounded-card border p-3 text-left font-bold text-ink disabled:opacity-100"
                    [class]="marketDay.hasEnded() ? 'border-transparent bg-canvas' : 'border-line bg-surface'"
                    [attr.data-item]="item.key()"
                    [disabled]="marketDay.hasEnded()"
                    (click)="markSoldOut(item, marketDay)"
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
                  @for (item of epuises(); track item.key()) {
                    <li>
                      <button
                        #row
                        type="button"
                        class="w-full rounded-card border p-3 text-left font-bold text-muted disabled:opacity-100"
                        [class]="marketDay.hasEnded() ? 'border-transparent bg-canvas' : 'border-line bg-surface-sunk'"
                        [attr.data-item]="item.key()"
                        [disabled]="marketDay.hasEnded()"
                        (click)="markAvailable(item, marketDay)"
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

        @if (!marketDay.hasEnded()) {
          <a [routerLink]="editorLink" class="mt-8 block text-center text-sm font-bold text-brand no-underline">
            Modifier le menu
          </a>
        }

      </ng-template>

      <ng-template #closing let-marketDay>
        @if (!marketDay.isAfterHours()) {
          @if (marketDay.isClosed()) {
            <mm-reopen-stand (reopen)="reopenStand()" />
          } @else {
            <button
              type="button"
              class="quiet mt-8 flex w-full max-w-xs mx-auto justify-center"
              [disabled]="!ordersInHand().isClear()"
              [attr.aria-describedby]="ordersInHand().isClear() ? null : 'orders-in-hand'"
              (click)="closeStand()"
            >
              @if (marketDay.isTrading()) {
                Fermer le stand
              } @else {
                Je ne peux pas venir aujourd'hui
              }
            </button>
            @if (!ordersInHand().isClear()) {
              <mm-orders-in-hand-notice id="orders-in-hand" class="mx-auto mt-2 max-w-xs" [orders]="ordersInHand()">Avant de fermer,</mm-orders-in-hand-notice>
            }
          }
        }

        @if (marketDay.canBeJudged()) {
          <a [routerLink]="bilanLink" class="btn-link mt-8 flex w-full max-w-xs mx-auto">Faire le bilan</a>
        }
      </ng-template>
    } @else {
      <mm-card back="/dashboard">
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
  private readonly route = inject(ActivatedRoute);
  private readonly now = inject(Now);
  private readonly viewport = inject(Viewport);

  readonly dishesOpen = signal(false);
  protected readonly keypadOpen = signal(false);
  protected readonly otherActionsOpen = signal(false);

  readonly marketId = this.route.snapshot.paramMap.get('marketId') ?? '';
  protected readonly ordersUnread = this.orders.failed(this.marketId);
  readonly date = this.route.snapshot.paramMap.get('date') ?? '';

  readonly editorLink = ['/dashboard/market', this.marketId, this.date, 'menu'];
  readonly bilanLink = ['/dashboard/market', this.marketId, this.date, 'bilan'];

  readonly loading = computed(() => this.marketDays.day().status === 'loading' || this.catalogue.loading());

  readonly failed = computed(() => this.marketDays.day().status === 'failed' || this.catalogue.failed());

  private readonly occurrence = computed(() => {
    const slot = this.marketDays.day();
    return slot.status === 'found' ? slot.day : undefined;
  });

  readonly today = computed(() => (this.occurrence()?.isToday() ? this.occurrence() : undefined));

  private readonly todaysOrders = this.orders.today(this.marketId);
  private readonly listsOrders = computed(() => this.todaysOrders().length > 0);
  protected readonly ordersInHand = computed(() => OrdersInHand.of(this.todaysOrders()));
  readonly hasTabs = computed(() => (this.paymentAccount.canTakePayments() || this.listsOrders()) && !this.today()?.hasEnded());
  readonly paymentsBlocked = computed(() => this.hasTabs() && !this.paymentAccount.canTakePayments());
  protected readonly takesOrders = computed(() => this.paymentAccount.canTakePayments() && (this.today()?.isOpenForOrders() ?? false));
  private readonly pause = this.orders.onlineOrdersPause(this.marketId);
  private readonly paused = computed(() => this.today() !== undefined && new OnlineOrdersPause(this.pause()).holdsAt(this.now.time()()));
  protected readonly offersPause = computed(() => this.takesOrders() && !this.paused());
  protected readonly ordersPaused = computed(() => this.paused() && !this.today()?.hasEnded());
  protected readonly onBoard = computed(() => this.viewport.isWide()() && this.hasTabs());
  protected readonly showsTabs = computed(() => this.hasTabs() && !this.onBoard());
  readonly showsDishes = computed(() => !this.hasTabs() || this.dishesOpen());

  readonly newOrderCount = this.orders.newOrderCount(this.marketId);

  private readonly daysMenu = computed(() => this.occurrence()?.menuOf(this.catalogue.items()) ?? []);

  private readonly offerings = computed(() => {
    const day = this.occurrence();
    return day ? this.daysMenu().flatMap((dish) => day.offeringsOf(dish)) : [];
  });

  readonly active = computed(() => this.offerings().filter((item) => !this.isSoldOut(item)));
  readonly epuises = computed(() => this.offerings().filter((item) => this.isSoldOut(item)));

  readonly note = signal('');

  private readonly dishRows = viewChildren<ElementRef<HTMLButtonElement>>('row');
  private readonly injector = inject(Injector);

  constructor() {
    this.reask();
    this.catalogue.load();
    this.paymentAccount.load();
    this.readTodaysOrders();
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

  private isSoldOut(item: Offering): boolean {
    const day = this.occurrence();
    return day ? item.isSoldOutOn(day) : false;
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

  markSoldOut(item: Offering, day: MarketDay): void {
    item.markSoldOut(this.marketDays, day);
    this.note.set(`${item.name()} épuisé`);
    this.focusRowOnceMoved(item.key());
  }

  markAvailable(item: Offering, day: MarketDay): void {
    item.markAvailable(this.marketDays, day);
    this.note.set(`${item.name()} disponible`);
    this.focusRowOnceMoved(item.key());
  }

  private focusRowOnceMoved(key: string): void {
    afterNextRender(
      { write: () => this.dishRows().find((row) => row.nativeElement.dataset['item'] === key)?.nativeElement.focus() },
      { injector: this.injector },
    );
  }
}
