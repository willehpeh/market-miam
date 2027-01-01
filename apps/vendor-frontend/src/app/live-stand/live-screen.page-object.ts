import { fireEvent, render, RenderResult, screen, within } from '@testing-library/angular';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { PageObject } from '../core/page-object';
import { LiveScreen } from './live-screen';
import { MarketDayFacade } from '../market-days/market-day.facade';
import { FakeMarketDayFacade } from '../market-days/fake.market-day.facade';
import { CatalogueFacade } from '../catalogue/catalogue.facade';
import { FakeCatalogueFacade } from '../catalogue/fake.catalogue.facade';
import { PaymentAccountFacade } from '../payment-account/payment-account.facade';
import { FakePaymentAccountFacade } from '../payment-account/fake.payment-account.facade';
import { OrdersFacade } from '../orders/orders.facade';
import { FakeOrdersFacade } from '../orders/fake.orders.facade';
import { OrderSound } from '../orders/order-sound';
import { FakeOrderSound } from '../orders/fake.order-sound';
import { ScreenWakeLock } from '../core/screen-wake-lock';
import { FakeScreenWakeLock } from '../core/fake.screen-wake-lock';
import { Viewport } from '../core/viewport';
import { FakeViewport } from '../core/fake.viewport';
import { Now } from '../core/now';
import { FakeNow } from '../core/fake.now';

export class LiveScreenPageObject extends PageObject<LiveScreen> {
  private constructor(view: RenderResult<LiveScreen>) {
    super(view);
  }

  static async render({
    marketDays = new FakeMarketDayFacade(),
    catalogue = new FakeCatalogueFacade(),
    paymentAccount = new FakePaymentAccountFacade(),
    orders = new FakeOrdersFacade(),
    now = new FakeNow(),
    sound = new FakeOrderSound(),
    wakeLock = new FakeScreenWakeLock(),
    viewport = new FakeViewport(),
  }: {
    marketDays?: MarketDayFacade;
    catalogue?: CatalogueFacade;
    paymentAccount?: PaymentAccountFacade;
    orders?: OrdersFacade;
    now?: Now;
    sound?: OrderSound;
    wakeLock?: ScreenWakeLock;
    viewport?: Viewport;
  } = {}) {
    const view = await render(LiveScreen, {
      providers: [
        provideRouter([]),
        { provide: MarketDayFacade, useValue: marketDays },
        { provide: CatalogueFacade, useValue: catalogue },
        { provide: PaymentAccountFacade, useValue: paymentAccount },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ marketId: 'market-1', date: '2026-08-15' }) } } },
        { provide: OrdersFacade, useValue: orders },
        { provide: Now, useValue: now },
        { provide: OrderSound, useValue: sound },
        { provide: ScreenWakeLock, useValue: wakeLock },
        { provide: Viewport, useValue: viewport },
      ],
    });
    return new LiveScreenPageObject(view);
  }

  querySoundSwitch(): HTMLElement | null {
    return screen.queryByRole('switch');
  }

  switchSound(): this {
    return this.press(screen.getByRole('switch'));
  }

  header(): HTMLElement {
    return screen.getByRole('heading', { level: 1 });
  }

  orders(): HTMLElement[] {
    return screen.queryAllByRole('article');
  }

  newOrders(): HTMLElement {
    return screen.getByRole('region', { name: /demandes/i });
  }

  ordersPanel(): HTMLElement {
    return screen.getByRole('region', { name: 'Commandes' });
  }

  queryOrdersPanel(): HTMLElement | null {
    return screen.queryByRole('region', { name: 'Commandes' });
  }

  ordersToPrepare(): HTMLElement {
    return screen.getByRole('region', { name: /^à préparer/i });
  }

  queryOrdersToPrepare(): HTMLElement | null {
    return screen.queryByRole('region', { name: /^à préparer/i });
  }

  handedOver(): HTMLElement {
    return screen.getByRole('region', { name: /remises/i });
  }

  orderNumbers(group: HTMLElement): string[] {
    return within(group)
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent?.match(/n° (\d+)/)?.[1] ?? '');
  }

  queryNewOrders(): HTMLElement | null {
    return screen.queryByRole('region', { name: /demandes/i });
  }

  queryRanOutButton(order: HTMLElement): HTMLElement | null {
    return within(order).queryByRole('button', { name: 'Plat épuisé' });
  }

  queryAcceptButton(order: HTMLElement): HTMLElement | null {
    return within(order).queryByRole('button', { name: 'Accepter' });
  }

  queryTakeBackButton(order: HTMLElement): HTMLElement | null {
    return within(order).queryByRole('button', { name: 'Annuler' });
  }

  queryHandOverWithoutCodeButton(order: HTMLElement): HTMLElement | null {
    return within(order).queryByRole('button', { name: 'Remis sans code' });
  }

  queryConfirmation(): HTMLElement | null {
    return screen.queryByRole('dialog');
  }

  private confirmation(): HTMLElement {
    return screen.getByRole('dialog');
  }

  queryCancelHandOverButton(): HTMLElement | null {
    const confirmation = this.queryConfirmation();
    return confirmation && within(confirmation).queryByRole('button', { name: 'Annuler' });
  }

  cancelHandOver(): this {
    return this.press(within(this.confirmation()).getByRole('button', { name: 'Annuler' }));
  }

  queryConfirmHandOverButton(): HTMLElement | null {
    const confirmation = this.queryConfirmation();
    return confirmation && within(confirmation).queryByRole('button', { name: 'Remettre sans code' });
  }

  confirmHandOver(): this {
    return this.press(within(this.confirmation()).getByRole('button', { name: 'Remettre sans code' }));
  }

  handOverWithoutCode(order: HTMLElement): this {
    return this.press(within(order).getByRole('button', { name: 'Remis sans code' }));
  }

  queryAlert(order: HTMLElement): HTMLElement | null {
    return within(order).queryByRole('alert');
  }

  queryDismissButton(order: HTMLElement): HTMLElement | null {
    return within(order).queryByRole('button', { name: 'Vu' });
  }

  dismiss(order: HTMLElement): this {
    return this.press(within(order).getByRole('button', { name: 'Vu' }));
  }

  accept(order: HTMLElement): this {
    return this.press(within(order).getByRole('button', { name: 'Accepter' }));
  }

  sayADishRanOut(order: HTMLElement): this {
    return this.press(within(order).getByRole('button', { name: 'Plat épuisé' }));
  }

  ranOutChoices(order: HTMLElement): HTMLElement[] {
    return within(order).queryAllByRole('checkbox');
  }

  chooseRanOut(order: HTMLElement, dish: string): this {
    return this.press(within(order).getByRole('checkbox', { name: new RegExp(dish) }));
  }

  markRanOutButton(order: HTMLElement): HTMLElement {
    return within(order).getByRole('button', { name: /Marquer comme épuisé/ });
  }

  markRanOut(order: HTMLElement): this {
    return this.press(this.markRanOutButton(order));
  }

  cancelRanOut(order: HTMLElement): this {
    return this.press(within(order).getByRole('button', { name: 'Annuler' }));
  }

  refusedByRanOut(order: HTMLElement): HTMLElement {
    return within(order).getByRole('status');
  }

  takeBack(order: HTMLElement): this {
    return this.press(within(order).getByRole('button', { name: 'Annuler' }));
  }

  queryPaymentsBlocked(): HTMLElement | null {
    return screen.queryByRole('alert');
  }

  queryOpenStripeButton(): HTMLElement | null {
    const blocked = this.queryPaymentsBlocked();
    return blocked && within(blocked).queryByRole('button', { name: 'Ouvrir mon Stripe' });
  }

  openStripe(): this {
    return this.press(within(screen.getByRole('alert')).getByRole('button', { name: 'Ouvrir mon Stripe' }));
  }

  queryEnterCodeButton(): HTMLElement | null {
    return screen.queryByRole('button', { name: 'Saisir un code' });
  }

  openKeypad(): this {
    return this.press(screen.getByRole('button', { name: 'Saisir un code' }));
  }

  queryKeypad(): HTMLElement | null {
    return screen.queryByRole('dialog', { name: 'Code du client' });
  }

  queryKey(key: string): HTMLElement | null {
    const keypad = this.queryKeypad();
    return keypad && within(keypad).queryByRole('button', { name: key });
  }

  typeCode(digits: string): this {
    [...digits].forEach((digit) => this.press(within(this.keypad()).getByRole('button', { name: digit })));
    return this;
  }

  erase(): this {
    return this.press(within(this.keypad()).getByRole('button', { name: 'Effacer' }));
  }

  codeTyped(): HTMLElement {
    return within(this.keypad()).getByRole('status', { name: 'Code saisi' });
  }

  queryCodeAlert(): HTMLElement | null {
    return within(this.keypad()).queryByRole('alert');
  }

  queryVerdictOn(orderNumber: number): HTMLElement | null {
    const named = { name: new RegExp(`n° ${orderNumber}\\b`) };
    return within(this.keypad()).queryByRole('status', named) ?? within(this.keypad()).queryByRole('alert', named);
  }

  leaveTheVerdictOn(orderNumber: number): this {
    return this.press(within(this.queryVerdictOn(orderNumber) as HTMLElement).getByRole('button'));
  }

  async dismissKeypad(): Promise<void> {
    (this.keypad() as HTMLDialogElement).close();
    await new Promise((closed) => setTimeout(closed));
    this.detectChanges();
  }

  saysTheCodeIsBeingChecked(): boolean {
    return within(this.keypad()).queryAllByRole('status').some((status) => status !== this.codeTyped());
  }

  disabledKeys(): number {
    return ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'Effacer'].filter((key) => (this.queryKey(key) as HTMLButtonElement | null)?.disabled).length;
  }

  queryCloseKeypadButton(): HTMLElement | null {
    const keypad = this.queryKeypad();
    return keypad && within(keypad).queryByRole('button', { name: 'Fermer' });
  }

  closeKeypad(): this {
    return this.press(within(this.keypad()).getByRole('button', { name: 'Fermer' }));
  }

  private keypad(): HTMLElement {
    return screen.getByRole('dialog', { name: 'Code du client' });
  }

  queryBoard(): HTMLElement | null {
    return this.queryOrdersToPrepare();
  }

  board(): HTMLElement {
    return this.ordersToPrepare();
  }

  tickets(): HTMLElement[] {
    return within(this.board()).queryAllByRole('article');
  }

  markReady(ticket: HTMLElement): this {
    return this.press(within(ticket).getByRole('button', { name: 'Prête' }));
  }

  readyOrders(): HTMLElement {
    return screen.getByRole('region', { name: /^prêtes/i });
  }

  queryReadyOrders(): HTMLElement | null {
    return screen.queryByRole('region', { name: /^prêtes/i });
  }

  queryLeftToPrepare(): HTMLElement | null {
    return screen.queryByRole('region', { name: /^reste à préparer/i });
  }

  leftToPrepare(): string[] {
    return within(screen.getByRole('region', { name: /^reste à préparer/i }))
      .getAllByRole('listitem')
      .map((dish) => dish.textContent?.replace(/\s+/g, ' ').trim() ?? '');
  }

  incomingRequest(): HTMLElement {
    return screen.getByRole('dialog', { name: /demande/i });
  }

  queryIncomingRequest(): HTMLElement | null {
    return screen.queryByRole('dialog', { name: /demande/i });
  }

  answerLater(): this {
    return this.press(within(this.incomingRequest()).getByRole('button', { name: 'Plus tard' }));
  }

  requestRow(orderNumber: number): HTMLElement {
    return within(this.newOrders()).getByRole('button', { name: new RegExp(`\\b${orderNumber}\\b`) });
  }

  showRequest(orderNumber: number): this {
    return this.press(this.requestRow(orderNumber));
  }

  dishesButton(): HTMLElement {
    return screen.getByRole('button', { name: /^plats/i });
  }

  openDishes(): this {
    return this.press(this.dishesButton());
  }

  dishesDrawer(): HTMLElement {
    return screen.getByRole('dialog', { name: /^plats/i });
  }

  queryDishesDrawer(): HTMLElement | null {
    return screen.queryByRole('dialog', { name: /^plats/i });
  }

  closeDishes(): this {
    return this.press(within(this.dishesDrawer()).getByRole('button', { name: 'Fermer' }));
  }

  openHandedOver(): this {
    return this.press(screen.getByRole('button', { name: /^remises/i }));
  }

  handedOverDialog(): HTMLElement {
    return screen.getByRole('dialog', { name: /^remises/i });
  }

  closeHandedOver(): this {
    return this.press(within(this.handedOverDialog()).getByRole('button', { name: 'Fermer' }));
  }

  openOtherActions(): this {
    return this.press(screen.getByRole('button', { name: 'Autres actions' }));
  }

  queryLateOpeningEntry(): HTMLElement | null {
    return screen.queryByRole('button', { name: 'Repousser le début des commandes' });
  }

  openLateOpening(): this {
    this.openOtherActions();
    return this.press(screen.getByRole('button', { name: 'Repousser le début des commandes' }));
  }

  queryLateOpeningSheet(): HTMLElement | null {
    return screen.queryByRole('dialog', { name: 'Repousser le début des commandes' });
  }

  lateOpeningAtATime(): HTMLElement {
    return within(this.lateOpeningSheet()).getByRole('radio', { name: 'Commandes à partir de' });
  }

  lateOpeningTime(): HTMLElement {
    return within(this.lateOpeningSheet()).getByRole('status');
  }

  openOrdersLaterButton(): HTMLElement {
    return within(this.lateOpeningSheet()).getByRole('button', { name: 'Cinq minutes de plus' });
  }

  openOrdersLater(): this {
    return this.press(this.openOrdersLaterButton());
  }

  openOrdersSoonerButton(): HTMLElement {
    return within(this.lateOpeningSheet()).getByRole('button', { name: 'Cinq minutes de moins' });
  }

  openOrdersSooner(): this {
    return this.press(this.openOrdersSoonerButton());
  }

  queryOpenOrdersByHand(): HTMLElement | null {
    const sheet = this.queryLateOpeningSheet();
    return sheet && within(sheet).queryByRole('radio', { name: 'Ouverture manuelle' });
  }

  queryCancelLateOpening(): HTMLElement | null {
    const sheet = this.queryLateOpeningSheet();
    return sheet && within(sheet).queryByRole('button', { name: 'Annuler' });
  }

  cancelLateOpening(): this {
    return this.press(within(this.lateOpeningSheet()).getByRole('button', { name: 'Annuler' }));
  }

  openOrdersByHand(): this {
    return this.press(within(this.lateOpeningSheet()).getByRole('radio', { name: 'Ouverture manuelle' }));
  }

  confirmLateOpening(): this {
    return this.press(within(this.lateOpeningSheet()).getByRole('button', { name: 'Confirmer' }));
  }

  queryRestoreNormalTime(): HTMLElement | null {
    const sheet = this.queryLateOpeningSheet();
    return sheet && within(sheet).queryByRole('button', { name: 'Rétablir l’heure normale' });
  }

  restoreNormalTime(): this {
    return this.press(within(this.lateOpeningSheet()).getByRole('button', { name: 'Rétablir l’heure normale' }));
  }

  private lateOpeningSheet(): HTMLElement {
    return screen.getByRole('dialog', { name: 'Repousser le début des commandes' });
  }

  touchTheBoard(): this {
    fireEvent.pointerDown(this.board());
    return this;
  }

  ordersButton(): HTMLElement {
    return within(this.dishesDrawer()).getByRole('button', { name: /^commandes/i });
  }

  backToTheOrders(): this {
    return this.press(this.ordersButton());
  }

  retryButton(): HTMLElement {
    return screen.getByRole('button', { name: /réessayer/i });
  }

  retry(): this {
    return this.press(this.retryButton());
  }

  loadingStatus(): HTMLElement {
    return screen.getByRole('status', { name: /chargement/i });
  }

  dish(name: string): HTMLElement {
    return screen.getByRole('button', { name });
  }

  queryDish(name: string): HTMLElement | null {
    return screen.queryByRole('button', { name });
  }

  menuSwitches(): { dish: string | null; onSale: boolean }[] {
    return screen
      .queryAllByRole('switch')
      .filter((row) => row.hasAttribute('data-item'))
      .map((row) => ({ dish: row.textContent.trim(), onSale: row.getAttribute('aria-checked') === 'true' }));
  }

  private soldOutGroup(): HTMLElement {
    return screen.getByRole('region', { name: /épuisé/i });
  }

  querySoldOutGroup(): HTMLElement | null {
    return screen.queryByRole('region', { name: /épuisé/i });
  }

  soldOutDish(name: string): HTMLElement {
    return within(this.soldOutGroup()).getByRole('button', { name });
  }

  querySoldOutDish(name: string): HTMLElement | null {
    const group = this.querySoldOutGroup();
    return group && within(group).queryByRole('button', { name });
  }

  markSoldOut(dish: string): this {
    return this.press(this.dish(dish));
  }

  restore(dish: string): this {
    return this.press(this.soldOutDish(dish));
  }

  editMenuLink(): HTMLElement {
    return screen.getByRole('link', { name: 'Modifier le menu' });
  }

  queryEditMenuLink(): HTMLElement | null {
    return screen.queryByRole('link', { name: 'Modifier le menu' });
  }

  queryEndedHeading(): HTMLElement | null {
    return screen.queryByRole('heading', { level: 2 });
  }

  queryReviewBilanLink(): HTMLElement | null {
    return screen.queryByRole('link', { name: 'Revoir le bilan' });
  }

  dashboardLinks(): HTMLElement[] {
    return screen.queryAllByRole('link').filter((link) => link.getAttribute('href') === '/dashboard');
  }

  bilanLink(): HTMLElement {
    return screen.getByRole('link', { name: 'Faire le bilan' });
  }

  queryBilanLink(): HTMLElement | null {
    return screen.queryByRole('link', { name: 'Faire le bilan' });
  }

  callOffButton(): HTMLElement {
    return screen.getByRole('button', { name: "Je ne peux pas venir aujourd'hui" });
  }

  queryCallOffButton(): HTMLElement | null {
    return screen.queryByRole('button', { name: /je ne peux pas venir/i });
  }

  closeStandButton(): HTMLElement {
    return screen.getByRole('button', { name: 'Fermer le stand' });
  }

  queryCloseStandStripeButton(): HTMLElement | null {
    const notice = document.getElementById(this.closeStandButton().getAttribute('aria-describedby') ?? '');
    return notice && within(notice).queryByRole('button', { name: 'Ouvrir mon Stripe' });
  }

  openStripeToRefund(): this {
    return this.press(this.queryCloseStandStripeButton() as HTMLElement);
  }

  queryCloseStandButton(): HTMLElement | null {
    return screen.queryByRole('button', { name: 'Fermer le stand' });
  }

  reopenStandButton(): HTMLElement {
    return screen.getByRole('button', { name: 'Rouvrir le stand' });
  }

  queryReopenStandButton(): HTMLElement | null {
    return screen.queryByRole('button', { name: 'Rouvrir le stand' });
  }

  callOff(): this {
    return this.press(this.callOffButton());
  }

  closeStand(): this {
    return this.press(this.closeStandButton());
  }

  reopenStand(): this {
    return this.press(this.reopenStandButton());
  }

  queryPauseButton(): HTMLElement | null {
    return screen.queryByRole('button', { name: 'Pause' });
  }

  openPause(): this {
    return this.press(screen.getByRole('button', { name: 'Pause' }));
  }

  queryPauseSheet(): HTMLElement | null {
    return screen.queryByRole('dialog', { name: 'Mettre les commandes en pause' });
  }

  pauseFor(): HTMLElement {
    return within(this.pauseSheet()).getByRole('radio', { name: 'Pendant' });
  }

  pauseMinutes(): HTMLElement {
    return within(this.pauseSheet()).getByRole('status');
  }

  lengthenPauseButton(): HTMLElement {
    return within(this.pauseSheet()).getByRole('button', { name: 'Cinq minutes de plus' });
  }

  lengthenPause(): this {
    return this.press(this.lengthenPauseButton());
  }

  shortenPauseButton(): HTMLElement {
    return within(this.pauseSheet()).getByRole('button', { name: 'Cinq minutes de moins' });
  }

  shortenPause(): this {
    return this.press(this.shortenPauseButton());
  }

  queryPauseUntilResumed(): HTMLElement | null {
    const sheet = this.queryPauseSheet();
    return sheet && within(sheet).queryByRole('radio', { name: 'Reprise manuelle' });
  }

  pauseUntilResumed(): this {
    return this.press(within(this.pauseSheet()).getByRole('radio', { name: 'Reprise manuelle' }));
  }

  queryPauseUntilDayEnd(): HTMLElement | null {
    const sheet = this.queryPauseSheet();
    return sheet && within(sheet).queryByRole('radio', { name: 'Jusqu’à la fin du marché' });
  }

  pauseUntilDayEnd(): this {
    return this.press(within(this.pauseSheet()).getByRole('radio', { name: 'Jusqu’à la fin du marché' }));
  }

  cancelPause(): this {
    return this.press(within(this.pauseSheet()).getByRole('button', { name: 'Annuler' }));
  }

  queryConfirmPauseButton(): HTMLElement | null {
    const sheet = this.queryPauseSheet();
    return sheet && within(sheet).queryByRole('button', { name: 'Mettre en pause' });
  }

  confirmPause(): this {
    return this.press(within(this.pauseSheet()).getByRole('button', { name: 'Mettre en pause' }));
  }

  private pauseSheet(): HTMLElement {
    return screen.getByRole('dialog', { name: 'Mettre les commandes en pause' });
  }

  queryLateOpeningBanner(): HTMLElement | null {
    return screen.queryByRole('region', { name: /commandes à partir de|ouverture manuelle/i });
  }

  queryModifyLateOpening(): HTMLElement | null {
    const banner = this.queryLateOpeningBanner();
    return banner && within(banner).queryByRole('button', { name: 'Modifier' });
  }

  modifyLateOpening(): this {
    return this.press(screen.getByRole('button', { name: 'Modifier' }));
  }

  queryOpenOrdersNow(): HTMLElement | null {
    const banner = this.queryLateOpeningBanner();
    return banner && within(banner).queryByRole('button', { name: 'Ouvrir maintenant' });
  }

  openOrdersNow(): this {
    return this.press(screen.getByRole('button', { name: 'Ouvrir maintenant' }));
  }

  queryOrdersEndedBanner(): HTMLElement | null {
    return screen.queryByRole('region', { name: /fin des commandes/i });
  }

  queryPauseBanner(): HTMLElement | null {
    return screen.queryByRole('region', { name: /en pause/i });
  }

  resume(): this {
    return this.press(within(this.pauseBanner()).getByRole('button', { name: 'Reprendre' }));
  }

  private pauseBanner(): HTMLElement {
    return screen.getByRole('region', { name: /en pause/i });
  }

  queryResumeButton(): HTMLElement | null {
    const banner = this.queryPauseBanner() ?? this.queryOrdersEndedBanner();
    return banner && within(banner).queryByRole('button', { name: 'Reprendre' });
  }

  leave(): void {
    this.view.fixture.destroy();
  }

  leaveTab(): this {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Reflect.deleteProperty(document, 'visibilityState');
    return this.detectChanges();
  }

  comeBackToTab(): this {
    document.dispatchEvent(new Event('visibilitychange'));
    return this.detectChanges();
  }
}
