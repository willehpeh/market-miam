import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, signal, viewChild, viewChildren } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Card } from '../core/card';
import { comingBackToTheApp } from '../core/coming-back-to-the-app';
import { Spinner } from '../core/spinner';
import { CatalogueFacade } from '../catalogue/catalogue.facade';
import { MarketDayFacade } from '../market-days/market-day.facade';
import { BilanDoor } from '../market-days/bilan-door';
import { ClosedNotice } from '../market-days/closed-notice';
import { ReopenStand } from '../market-days/reopen-stand';
import { Offering } from '../market-days/offering';
import { PaymentAccountFacade } from '../payment-account/payment-account.facade';
import { PaymentsBlocked } from '../payment-account/payments-blocked';
import { OrdersFacade } from '../orders/orders.facade';
import { WaitingOrders } from '../orders/waiting-orders';
import { TodaysOrders } from '../orders/todays-orders';
import { CodeKeypad } from '../orders/code-keypad';
import { OrdersInHand } from '../orders/orders-in-hand';
import { DayPhaseLabel } from './day-phase-label';
import { OtherActions } from './other-actions';
import { Now } from '../core/now';
import { MarketDay } from '../market-days/market-day';
import { PauseOrders } from '../orders/pause-orders';
import { LateOpening } from '../orders/late-opening';
import { OrdersHeld } from '../orders/orders-held';
import { OrdersPaused } from '../orders/orders-paused';
import { OnlineOrdersPause } from '../orders/online-orders-pause';
import { OrderSoundConfig } from '../orders/order-sound-config';
import { CounterBoard } from '../orders/counter-board';
import { Viewport } from '../core/viewport';

@Component({
  selector: 'mm-live-screen',
  host: { '[class]': "onBoard() ? 'flex h-[calc(100dvh-1.5rem)] flex-col' : ''" },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BilanDoor, Card, ClosedNotice, CodeKeypad, CounterBoard, DayPhaseLabel, LateOpening, OrdersHeld, OrderSoundConfig, OtherActions, OrdersPaused, PauseOrders, PaymentsBlocked, ReopenStand, NgTemplateOutlet, RouterLink, Spinner, TodaysOrders],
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
      <div class="-mx-6 -mt-3 border-b border-line bg-surface">
        <header class="relative mx-auto flex items-center gap-2 py-3 pr-4 pl-2" [class]="onBoard() ? '' : 'max-w-4xl'">
          <a routerLink="/dashboard" class="icon-btn grid size-11 shrink-0 place-items-center" aria-label="Retour au tableau de bord">
            <svg width="18" height="18" viewBox="0 0 320 512" fill="currentColor" aria-hidden="true">
              <path d="M9.4 233.4c-12.5 12.5-12.5 32.8 0 45.3l192 192c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L77.3 256 246.6 86.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-192 192z" />
            </svg>
          </a>
          <h1 class="min-w-0 grow">
            <span class="block text-lg leading-6 font-bold text-ink" [class.truncate]="onBoard()">{{ marketDay.marketName() }}</span>
            <span class="block font-sans text-sm leading-5 font-normal text-ink-soft" [class.truncate]="onBoard()">{{ marketDay.label() }} · {{ marketDay.hours() }}<mm-day-phase-label [phase]="marketDay.phase()" /></span>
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
          @if (showsOrders()) {
            <mm-other-actions [closeLabel]="closeLabel()" [ordersInHand]="ordersInHand()" [offersDishes]="dishesAreInTheMenu()" [soldOutCount]="epuises().length" [offersLateOpening]="offersLateOpening()" [editorLink]="editorLink" (openDishes)="openDishes()" (closeStand)="closeStand()" (openLateOpening)="lateOpening()?.open()" />
          }
        </header>
        @if (offersLateOpening()) {
          @if (marketDay.startsAt(); as opensAt) {
            <mm-late-opening [marketId]="marketDay.marketId()" [marketOpensAt]="opensAt" [marketEndsAt]="marketDay.endsAt()" [alreadySet]="ordersHeld()" />
          }
        }
        @if (takesOrders() && !onBoard()) {
          <mm-order-sound-config />
        }
        @if (ordersHeld()) {
          <mm-orders-held [marketId]="marketDay.marketId()" [marketOpen]="marketDay.isTrading()" (modify)="lateOpening()?.open()" />
        } @else if (ordersPaused()) {
          <mm-orders-paused [marketId]="marketDay.marketId()" [marketEndsAt]="marketDay.endsAt()" />
        }
        @if (paymentsBlocked()) {
          <mm-payments-blocked />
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
          @if (showsOrders()) {
            <section aria-label="Commandes">
              @if (ordersUnread()) {
                <p role="alert" class="text-sm text-ink-soft">Les commandes n'ont pas pu être chargées.</p>
              }
              <mm-todays-orders [marketId]="marketId" />
              <mm-code-keypad class="sticky bottom-4 mt-6 block" [marketId]="marketId" />
            </section>
            @if (dishesOpen()) {
              <section role="dialog" aria-modal="true" aria-labelledby="dishes-heading" class="fixed inset-0 z-30 overflow-y-auto overscroll-contain bg-canvas">
                <div class="sticky top-0 flex items-center justify-between gap-4 border-b border-line bg-surface py-3 pr-4 pl-6">
                  <h2 id="dishes-heading" class="text-xl font-bold text-ink">Plats épuisés</h2>
                  <button type="button" class="quiet px-3 py-2 text-sm" (click)="openOrders()">
                    Commandes
                    @if (newOrderCount()) {
                      <span class="count-badge">{{ newOrderCount() }}</span>
                    }
                  </button>
                </div>
                <div class="mx-auto max-w-4xl px-6 pb-8">
                  <ng-container [ngTemplateOutlet]="dishes" [ngTemplateOutletContext]="{ $implicit: marketDay }" />
                </div>
              </section>
            }
          }

          @if (marketDay.isClosed()) {
            <mm-closed-notice />
          }

          @if (!showsOrders()) {
            @if (!marketDay.hasEnded()) {
              <ng-container [ngTemplateOutlet]="dishes" [ngTemplateOutletContext]="{ $implicit: marketDay }" />
            }
            <ng-container [ngTemplateOutlet]="closing" [ngTemplateOutletContext]="{ $implicit: marketDay }" />
          }

          <p aria-live="polite" class="sr-only">{{ note() }}</p>
        </div>
      }

      <ng-template #dishes let-marketDay>
        <p class="mt-4 text-base text-ink-soft">Touchez un plat pour le marquer comme épuisé.</p>
        <ul class="mt-6 space-y-2">
          @for (item of active(); track item.key()) {
            @let refused = waitingFor(item);
            <li>
              <button
                #row
                type="button"
                class="w-full rounded-card border border-line bg-surface p-3 text-left font-bold text-ink"
                [attr.data-item]="item.key()"
                [attr.aria-describedby]="refused ? 'refuses-' + $index : null"
                (click)="markSoldOut(item, marketDay)"
              >
                {{ item.name() }}
              </button>
              @if (refused) {
                <p [id]="'refuses-' + $index" class="px-3 pt-1 text-sm text-ink-soft">Refuse {{ refused }} {{ refused > 1 ? 'commandes' : 'commande' }} en attente</p>
              }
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
                    class="w-full rounded-card border border-line bg-surface-sunk p-3 text-left font-bold text-muted"
                    [attr.data-item]="item.key()"
                    (click)="markAvailable(item, marketDay)"
                  >
                    {{ item.name() }}
                  </button>
                </li>
              }
            </ul>
          </section>
        }

        @if (!dishesAreInTheMenu()) {
          <a [routerLink]="editorLink" class="mt-8 block text-center text-sm font-bold text-brand no-underline">
            Modifier le menu
          </a>
        }
      </ng-template>

      <ng-template #closing let-marketDay>
        @if (marketDay.isAfterHours()) {
          <section class="mx-auto mt-6 max-w-md rounded-card border border-line bg-surface p-6 text-center shadow-soft">
            <h2 class="text-xl font-bold text-ink">Marché terminé</h2>
            @if (marketDay.canBeJudged()) {
              <mm-bilan-door class="mt-5" [link]="bilanLink" [judged]="judged()" />
            }
          </section>
          <a routerLink="/dashboard" class="mt-6 block text-center text-sm font-bold text-brand no-underline">Retour au tableau de bord</a>
        } @else {
          @if (marketDay.isClosed()) {
            <mm-reopen-stand (reopen)="reopenStand()" />
          } @else {
            <button
              type="button"
              class="quiet mt-8 flex w-full max-w-xs mx-auto justify-center"
              (click)="closeStand()"
            >
              {{ closeLabel() }}
            </button>
          }
          @if (marketDay.canBeJudged()) {
            <mm-bilan-door class="mx-auto mt-8 max-w-xs text-center" [link]="bilanLink" [judged]="judged()" />
          }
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
  private readonly waitingOrders = computed(() => new WaitingOrders(this.todaysOrders()));
  private readonly listsOrders = computed(() => this.todaysOrders().length > 0);
  protected readonly ordersInHand = computed(() => OrdersInHand.of(this.todaysOrders()));
  protected readonly closeLabel = computed(() => (this.today()?.isTrading() ? 'Fermer le stand' : 'Je ne peux pas venir aujourd\'hui'));
  readonly showsOrders = computed(() => (this.paymentAccount.canTakePayments() || this.listsOrders()) && !this.today()?.hasEnded());
  readonly paymentsBlocked = computed(() => this.showsOrders() && !this.paymentAccount.canTakePayments());
  protected readonly takesOrders = computed(() => this.paymentAccount.canTakePayments() && (this.today()?.isOpenForOrders() ?? false));
  protected readonly lateOpening = viewChild(LateOpening);
  protected readonly offersLateOpening = computed(() => this.paymentAccount.canTakePayments() && (this.today()?.awaitsItsOpening() ?? false));
  private readonly pause = this.orders.onlineOrdersPause(this.marketId);
  private readonly todaysPause = computed(() => new OnlineOrdersPause(this.pause()));
  private readonly paused = computed(() => this.today() !== undefined && this.todaysPause().isPausedAt(this.now.time()()));
  protected readonly offersPause = computed(() => this.takesOrders() && !this.paused());
  protected readonly ordersHeld = computed(() => this.paused() && !this.today()?.hasEnded() && this.todaysPause().wasSetBefore(this.today()?.startsAt()));
  protected readonly ordersPaused = computed(() => this.paused() && !this.today()?.hasEnded());
  protected readonly onBoard = computed(() => this.viewport.isWide()() && this.showsOrders());
  protected readonly dishesAreInTheMenu = computed(() => this.showsOrders() && !this.onBoard());

  readonly newOrderCount = this.orders.newOrderCount(this.marketId);

  private readonly daysMenu = computed(() => this.occurrence()?.menuOf(this.catalogue.items()) ?? []);

  private readonly offerings = computed(() => {
    const day = this.occurrence();
    return day ? this.daysMenu().flatMap((dish) => day.offeringsOf(dish)) : [];
  });

  protected readonly judged = computed(() => this.occurrence()?.isJudged(this.daysMenu()) ?? false);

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
    comingBackToTheApp()
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.reask();
        this.readTodaysOrders();
        this.openOrders();
      });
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

  protected waitingFor(item: Offering): number {
    return this.waitingOrders().askingFor(item.choice());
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
