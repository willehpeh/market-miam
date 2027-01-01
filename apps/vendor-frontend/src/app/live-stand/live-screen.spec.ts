import { screen, waitFor, within } from '@testing-library/angular';
import { LiveScreenPageObject } from './live-screen.page-object';
import { FakeMarketDayFacade } from '../market-days/fake.market-day.facade';
import { testMarketDayView as day } from '../market-days/test-market-day-view.builder';
import { MarketDayView } from '../market-days/market-days';
import { catalogueOf } from '../catalogue/fake.catalogue.facade';
import { CatalogueItemView } from '../catalogue/catalogue';
import { catalogueItem } from '../catalogue/catalogue-item.builder';
import { FakePaymentAccountFacade } from '../payment-account/fake.payment-account.facade';
import { FakeOrdersFacade } from '../orders/fake.orders.facade';
import { ListedOrderLineView, ListedOrderView } from '../orders/listed-order';
import { listedOrder } from '../orders/listed-order.builder';
import { FakeOrderSound } from '../orders/fake.order-sound';
import { FakeScreenWakeLock } from '../core/fake.screen-wake-lock';
import { FakeViewport } from '../core/fake.viewport';
import { Now } from '../core/now';
import { FakeNow } from '../core/fake.now';

const item = (itemId: string, name: string): CatalogueItemView => catalogueItem({ itemId, name });

const samoussas = (): CatalogueItemView =>
  catalogueItem({
    itemId: 'item-1',
    name: 'Samoussas',
    price: undefined,
    variants: [
      { id: 'six', name: '6 pièces', description: '', price: 600 },
      { id: 'twelve', name: '12 pièces', description: '', price: 1100 },
    ],
  });

const BOURGUIGNON_AND_SIX_SAMOUSSAS: ListedOrderLineView[] = [
  { name: 'Bourguignon', quantity: 1, dishId: 'item-2' },
  { name: 'Samoussas · 6 pièces', quantity: 1, dishId: 'item-1', variantId: 'six' },
];

function arrived(view: MarketDayView): FakeMarketDayFacade {
  const marketDays = new FakeMarketDayFacade();
  marketDays.showing(view);
  return marketDays;
}

function takingOrders(): FakePaymentAccountFacade {
  const paymentAccount = new FakePaymentAccountFacade();
  paymentAccount.answering({ canTakePayments: true, registration: 'confirmed', awaitingDetails: false });
  return paymentAccount;
}

function todaysOrders(...orders: Partial<ListedOrderView>[]): FakeOrdersFacade {
  const facade = new FakeOrdersFacade();
  facade.with('market-1', orders.map(listedOrder));
  return facade;
}

function threeAccepted(): FakeOrdersFacade {
  return todaysOrders(
    { orderId: 'order-11', number: 11, state: 'paid', acceptedAt: '11:40', lines: [{ name: 'Bourguignon', quantity: 2 }, { name: 'Samoussas · 6 pièces', quantity: 1 }] },
    { orderId: 'order-12', number: 12, state: 'accepted', acceptedAt: '11:45', lines: [{ name: 'Bourguignon', quantity: 1 }, { name: 'Samoussas · 12 pièces', quantity: 1 }] },
    { orderId: 'order-13', number: 13, state: 'paid', acceptedAt: '11:50', lines: [{ name: 'Tarte tatin', quantity: 1 }] },
  );
}

function at(time: string): FakeNow {
  const now = new FakeNow();
  now.isAt(time);
  return now;
}

function pausedUntilNoon(orders = new FakeOrdersFacade()): FakeOrdersFacade {
  orders.pausing('market-1', { kind: 'timed', since: '2026-08-15T09:00:00.000Z', until: '2026-08-15T10:00:00.000Z' });
  orders.loadOnlineOrdersPause('market-1');
  return orders;
}

function pausedUntilResumed(orders = new FakeOrdersFacade()): FakeOrdersFacade {
  orders.pausing('market-1', { kind: 'until-resumed', since: '2026-08-15T09:00:00.000Z' });
  orders.loadOnlineOrdersPause('market-1');
  return orders;
}

function openOnATradingDay(orders: FakeOrdersFacade, now: Now = at('00:00')): Promise<LiveScreenPageObject> {
  return LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'trading' })), paymentAccount: takingOrders(), orders, now });
}

function openBeforeTheMarket(orders = new FakeOrdersFacade()): Promise<LiveScreenPageObject> {
  return LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'due' })), paymentAccount: takingOrders(), orders, now: at('07:30') });
}

function heldUntilAQuarterPastEight(orders = new FakeOrdersFacade()): FakeOrdersFacade {
  orders.pausing('market-1', { kind: 'timed', since: '2026-08-15T05:30:00.000Z', until: '2026-08-15T06:15:00.000Z' });
  orders.loadOnlineOrdersPause('market-1');
  return orders;
}

function openHearing(sound: FakeOrderSound, wakeLock = new FakeScreenWakeLock()): Promise<LiveScreenPageObject> {
  return LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'trading' })), paymentAccount: takingOrders(), sound, wakeLock });
}

function muted(sound = new FakeOrderSound()): FakeOrderSound {
  sound.mute();
  return sound;
}

function unableToKeepAwake(): FakeScreenWakeLock {
  const wakeLock = new FakeScreenWakeLock();
  wakeLock.cannotKeepAwake();
  return wakeLock;
}

function awaitingTheFirstTouch(): FakeOrderSound {
  const sound = new FakeOrderSound();
  sound.awaitTheFirstTouch();
  return sound;
}

describe('LiveScreen', () => {
  it('waits while the day is still arriving', async () => {
    const page = await LiveScreenPageObject.render();

    expect(page.loadingStatus()).toBeTruthy();
  });

  it('waits while the catalogue is still arriving', async () => {
    const marketDays = arrived(day({ phase: 'due' }));
    const catalogue = catalogueOf();
    catalogue.loading.set(true);
    const page = await LiveScreenPageObject.render({ marketDays, catalogue });

    expect(page.loadingStatus()).toBeTruthy();
  });

  it('asks for the catalogue its rows are named from', async () => {
    const marketDays = arrived(day({ phase: 'due' }));
    const catalogue = catalogueOf();
    await LiveScreenPageObject.render({ marketDays, catalogue });

    expect(catalogue.loaded).toBe(true);
  });

  it('opens on its orders for a vendor who takes orders', async () => {
    const page = await LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'trading' })), paymentAccount: takingOrders() });

    expect(page.ordersPanel()).toBeInTheDocument();
  });

  it('lists no orders to a vendor who takes none', async () => {
    const page = await LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'trading' })) });

    expect(page.queryOrdersPanel()).toBeNull();
  });

  it('keeps its orders once the account stops taking payments, while the day lists some', async () => {
    const page = await LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'trading' })), orders: todaysOrders({ number: 12, state: 'paid' }) });

    expect(page.queryOrdersPanel()).toBeInTheDocument();
  });

  it('says above its orders that payments are blocked, once the account stops taking them', async () => {
    const page = await LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'trading' })), orders: todaysOrders({ number: 12, state: 'paid' }) });

    const blocked = page.queryPaymentsBlocked();
    expect(blocked).toBeInTheDocument();
    expect(blocked?.compareDocumentPosition(page.ordersPanel())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('says nothing of blocked payments while the account takes them', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 12, state: 'paid' }));

    expect(page.queryPaymentsBlocked()).toBeNull();
  });

  it('opens the vendor’s Stripe from the word that payments are blocked', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    const page = await LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'trading' })), paymentAccount, orders: todaysOrders({ number: 12, state: 'paid' }) });
    expect(page.queryOpenStripeButton()).toBeInTheDocument();

    page.openStripe();

    expect(paymentAccount.openingStripe()).toBe(true);
  });

  it.each([
    ['closed by hand', day({ phase: 'trading', closed: true })],
    ['past its end time', day({ phase: 'over' })],
  ])('lists no orders once the day has ended, %s', async (_, ended) => {
    const page = await LiveScreenPageObject.render({ marketDays: arrived(ended), paymentAccount: takingOrders() });

    expect(page.queryOrdersPanel()).toBeNull();
  });

  it('lists today’s orders at its market under Commandes', async () => {
    const page = await openOnATradingDay(todaysOrders({ lines: [{ name: 'Bourguignon', quantity: 1 }] }));

    expect(page.orders()).toHaveLength(1);
    expect(within(page.orders()[0]).getByText(/Bourguignon/)).toBeTruthy();
  });

  it('heads each order with its number', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14 }));

    expect(within(page.orders()[0]).getByRole('heading', { name: /14/ })).toBeTruthy();
  });

  it('names the customer who gave a name with their order', async () => {
    const page = await openOnATradingDay(todaysOrders({ customerName: 'Marie' }));

    expect(within(page.orders()[0]).queryByText(/Marie/)).toBeTruthy();
  });

  it('says how many of each dish an order asks for', async () => {
    const page = await openOnATradingDay(todaysOrders({ lines: [{ name: 'Curry de légumes', quantity: 2 }] }));

    expect(page.orders()[0]).toHaveTextContent('2 × Curry de légumes');
  });

  it('gives each order its total', async () => {
    const page = await openOnATradingDay(todaysOrders({ total: 2500 }));

    expect(within(page.orders()[0]).getByText(/25,00/)).toBeTruthy();
  });

  it('gathers the orders awaiting an answer under a heading that counts them', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14 }, { number: 15 }));

    expect(within(page.newOrders()).getAllByRole('article')).toHaveLength(2);
    expect(within(page.newOrders()).getByRole('heading', { level: 2, name: /2/ })).toBeTruthy();
  });

  it('offers to refuse or accept an order awaiting an answer, under Demandes', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14 }));
    const order = within(page.newOrders()).getByRole('article');

    expect(page.queryRanOutButton(order)).toBeInTheDocument();
    expect(page.queryAcceptButton(order)).toBeInTheDocument();
  });

  const openWaitingFor = async (...orders: Partial<ListedOrderView>[]) => {
    const marketDays = arrived(day({ phase: 'trading' }));
    const listed = todaysOrders(...orders);
    const page = await LiveScreenPageObject.render({ marketDays, paymentAccount: takingOrders(), orders: listed, now: at('00:00') });
    return { page, marketDays, listed, order: within(page.newOrders()).getAllByRole('article')[0] };
  };

  it('makes an order’s lines boxes to tick once the vendor says a dish ran out, in place of its answers, with nothing to mark yet', async () => {
    const { page, order } = await openWaitingFor({ number: 14, lines: BOURGUIGNON_AND_SIX_SAMOUSSAS });

    page.sayADishRanOut(order);

    expect(page.ranOutChoices(order)).toHaveLength(2);
    expect(page.queryAcceptButton(order)).toBeNull();
    expect(page.markRanOutButton(order)).toBeDisabled();
  });

  it('marks each dish the vendor ticked sold out, a format for a line ordered in one, and sends no answer to the order itself', async () => {
    const { page, marketDays, listed, order } = await openWaitingFor({ number: 14, lines: BOURGUIGNON_AND_SIX_SAMOUSSAS });

    page.sayADishRanOut(order).chooseRanOut(order, 'Bourguignon').chooseRanOut(order, 'Samoussas').markRanOut(order);

    expect(marketDays.availabilityChanges).toEqual([{ marketId: 'market-1', date: '2026-08-15', itemId: 'item-2', soldOut: true }]);
    expect(marketDays.variantAvailabilityChanges).toEqual([
      { marketId: 'market-1', date: '2026-08-15', itemId: 'item-1', variantId: 'six', soldOut: true },
    ]);
    expect(listed.today('market-1')()).toEqual([expect.not.objectContaining({ unsentAnswer: expect.anything() })]);
  });

  it('marks nothing for a dish ticked then unticked', async () => {
    const { page, marketDays, order } = await openWaitingFor({ number: 14, lines: BOURGUIGNON_AND_SIX_SAMOUSSAS });

    page.sayADishRanOut(order).chooseRanOut(order, 'Bourguignon').chooseRanOut(order, 'Samoussas').chooseRanOut(order, 'Bourguignon').markRanOut(order);

    expect(marketDays.availabilityChanges).toEqual([]);
    expect(marketDays.variantAvailabilityChanges).toHaveLength(1);
  });

  it('says how many waiting orders the ticked dishes would refuse, each order once, an accepted one never', async () => {
    const { page, order } = await openWaitingFor(
      { orderId: 'order-14', number: 14, lines: BOURGUIGNON_AND_SIX_SAMOUSSAS },
      { orderId: 'order-15', number: 15, lines: [{ name: 'Bourguignon', quantity: 2, dishId: 'item-2' }] },
      { orderId: 'order-16', number: 16, state: 'accepted', acceptedAt: '11:45', lines: [{ name: 'Bourguignon', quantity: 1, dishId: 'item-2' }] },
    );

    page.sayADishRanOut(order).chooseRanOut(order, 'Samoussas');
    expect(page.refusedByRanOut(order)).toHaveTextContent(/\b1\b/);

    page.chooseRanOut(order, 'Bourguignon');
    expect(page.refusedByRanOut(order)).toHaveTextContent(/\b2\b/);
  });

  it('gives the answers back, marking nothing, when the vendor gives up saying a dish ran out', async () => {
    const { page, marketDays, order } = await openWaitingFor({ number: 14, lines: BOURGUIGNON_AND_SIX_SAMOUSSAS });

    page.sayADishRanOut(order).chooseRanOut(order, 'Bourguignon').cancelRanOut(order);

    expect(page.queryAcceptButton(order)).toBeInTheDocument();
    expect(page.ranOutChoices(order)).toEqual([]);
    expect(marketDays.availabilityChanges).toEqual([]);
  });

  it('puts an order just accepted under À préparer at once, offering there only to take it back', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14 }));

    page.accept(within(page.newOrders()).getByRole('article'));

    expect(page.queryOrdersToPrepare()).toBeInTheDocument();
    expect(page.queryNewOrders()).toBeNull();
    const ticket = page.tickets()[0];
    expect(within(ticket).getAllByRole('button')).toEqual([page.queryTakeBackButton(ticket)]);
  });

  it('gives the answers back once an accept is taken back', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14 }));
    page.accept(within(page.newOrders()).getByRole('article'));

    page.takeBack(page.orders()[0]);

    const order = within(page.newOrders()).getByRole('article');
    expect(page.queryAcceptButton(order)).toBeInTheDocument();
    expect(page.queryRanOutButton(order)).toBeInTheDocument();
    expect(page.queryTakeBackButton(order)).toBeNull();
  });

  it.each(['cancelled', 'expired'])('keeps an order %s under Demandes, with no answer to give, until the vendor says they understood', async (state) => {
    const page = await openOnATradingDay(todaysOrders({ number: 14, state }));

    expect(page.queryNewOrders()).toBeInTheDocument();
    const order = within(page.newOrders()).getByRole('article');
    expect(page.queryDismissButton(order)).toBeInTheDocument();
    expect(page.queryAcceptButton(order)).toBeNull();
    expect(page.queryRanOutButton(order)).toBeNull();
  });

  it('gives the answers back, saying so on the card, when an answer could not be sent', async () => {
    const orders = todaysOrders({ number: 14 });
    const page = await openOnATradingDay(orders);
    page.accept(within(page.newOrders()).getByRole('article'));

    orders.goUnreachable();
    orders.sendUnsentAnswers();
    page.detectChanges();

    expect(page.queryNewOrders()).toBeInTheDocument();
    const order = within(page.newOrders()).getByRole('article');
    expect(page.queryAlert(order)).toBeInTheDocument();
    expect(page.queryAcceptButton(order)).toBeInTheDocument();
    expect(page.queryRanOutButton(order)).toBeInTheDocument();
  });

  it('says no more that an answer could not be sent once the vendor answers again', async () => {
    const orders = todaysOrders({ number: 14 });
    const page = await openOnATradingDay(orders);
    page.accept(within(page.newOrders()).getByRole('article'));
    orders.goUnreachable();
    orders.sendUnsentAnswers();
    page.detectChanges();

    page.accept(within(page.newOrders()).getByRole('article')).takeBack(page.orders()[0]);

    expect(page.queryAlert(page.orders()[0])).toBeNull();
  });

  it('takes an order cancelled away once the vendor says they understood', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14, state: 'cancelled' }));

    page.dismiss(within(page.newOrders()).getByRole('article'));

    expect(page.orders()).toEqual([]);
  });

  it('puts an order accepted under À préparer', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 13, state: 'accepted' }));

    expect(page.queryNewOrders()).toBeNull();
    expect(page.orderNumbers(page.ordersToPrepare())).toEqual(['13']);
  });

  it.each([
    'not-collected',
    'refused',
    'refused-by-closing',
    'forfeited',
    'refunded',
    'disputed',
  ])('shows no order %s', async (state) => {
    const page = await openOnATradingDay(todaysOrders({ state }));

    expect(page.orders()).toEqual([]);
  });

  it('moves an order marked ready from À préparer into the orders ready', async () => {
    const page = await openOnATradingDay(threeAccepted());

    page.markReady(page.tickets()[0]);

    expect(page.queryReadyOrders()).toBeInTheDocument();
    expect(page.orderNumbers(page.readyOrders())).toEqual(['11']);
    expect(page.orderNumbers(page.ordersToPrepare())).toEqual(['12', '13']);
  });

  it('puts an order ready back in its place under À préparer once that is taken back', async () => {
    const page = await openOnATradingDay(threeAccepted());
    page.markReady(page.tickets()[1]);

    page.takeBack(within(page.readyOrders()).getByRole('article'));

    expect(page.orderNumbers(page.ordersToPrepare())).toEqual(['11', '12', '13']);
    expect(page.queryReadyOrders()).toBeNull();
  });

  it('still has an order ready after a look at the dishes', async () => {
    const page = await openOnATradingDay(threeAccepted());
    page.markReady(page.tickets()[0]);

    page.openOtherActions().openDishes().backToTheOrders();

    expect(page.orderNumbers(page.readyOrders())).toEqual(['11']);
  });

  it.each([
    ['phone', new FakeViewport()],
    ['tablet', new FakeViewport().widen()],
  ])('hands an order ready over without its code, on a %s', async (_, viewport) => {
    const page = await LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'trading' })), paymentAccount: takingOrders(), orders: threeAccepted(), viewport });
    page.markReady(page.tickets()[0]);
    const ready = within(page.readyOrders()).getByRole('article');
    expect(page.queryHandOverWithoutCodeButton(ready)).toBeInTheDocument();

    page.handOverWithoutCode(ready).confirmHandOver();

    expect(page.queryReadyOrders()).toBeNull();
  });

  it('offers no hand-over of an order ready while its payment is still passing', async () => {
    const page = await openOnATradingDay(threeAccepted());

    page.markReady(page.tickets()[1]);

    expect(page.queryHandOverWithoutCodeButton(within(page.readyOrders()).getByRole('article'))).toBeNull();
  });

  it('keeps an order ready, saying so on it, when its hand-over could not be sent', async () => {
    const orders = threeAccepted();
    const page = await openOnATradingDay(orders);
    page.markReady(page.tickets()[0]).handOverWithoutCode(within(page.readyOrders()).getByRole('article')).confirmHandOver();

    orders.goUnreachable();
    orders.sendHandOvers();
    page.detectChanges();

    expect(page.queryAlert(within(page.readyOrders()).getByRole('article'))).toBeInTheDocument();
  });

  it('offers to hand a paid order over without its code', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 12, state: 'paid' }));
    const order = within(page.ordersToPrepare()).getByRole('article');

    expect(page.queryHandOverWithoutCodeButton(order)).toBeInTheDocument();
  });

  it('asks to confirm a hand-over without the code, showing the order’s number and dishes', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 12, state: 'paid', lines: [{ name: 'Curry de légumes', quantity: 1 }] }));

    page.handOverWithoutCode(within(page.ordersToPrepare()).getByRole('article'));

    expect(page.queryConfirmation()).toHaveTextContent(/12/);
    expect(page.queryConfirmation()).toHaveTextContent(/Curry de légumes/);
  });

  it('leaves an order to prepare once the vendor cancels its hand-over without the code', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 12, state: 'paid' }));
    page.handOverWithoutCode(within(page.ordersToPrepare()).getByRole('article'));
    expect(page.queryCancelHandOverButton()).toBeInTheDocument();

    page.cancelHandOver();

    expect(page.queryConfirmation()).toBeNull();
    expect(within(page.ordersToPrepare()).getByRole('article')).toHaveTextContent(/12/);
  });

  it('moves an order handed over without the code from À préparer into Remises', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 12, state: 'paid' }));
    page.handOverWithoutCode(within(page.ordersToPrepare()).getByRole('article'));
    expect(page.queryConfirmHandOverButton()).toBeInTheDocument();

    page.confirmHandOver();

    expect(page.queryOrdersToPrepare()).toBeNull();
    expect(within(page.handedOver()).getByRole('article')).toHaveTextContent(/12/);
  });

  it('keeps the orders handed over folded away under Remises', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 12, state: 'collected' }));

    expect(within(page.handedOver()).getByRole('article')).not.toBeVisible();
  });

  it('counts the orders handed over under Remises', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 11, state: 'collected' }, { number: 12, state: 'collected-without-code' }));

    expect(within(page.handedOver()).getByRole('heading', { level: 2 })).toHaveTextContent(/2/);
  });

  it('says an order handed over without the code was', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 12, state: 'collected-without-code' }));
    const order = within(page.handedOver()).getByRole('article');

    expect(order).toHaveTextContent(/sans code/);
  });

  it('leaves an order to prepare, saying so on its ticket, when its hand-over could not be sent', async () => {
    const orders = todaysOrders({ number: 12, state: 'paid' });
    const page = await openOnATradingDay(orders);
    page.handOverWithoutCode(within(page.ordersToPrepare()).getByRole('article')).confirmHandOver();

    orders.goUnreachable();
    orders.sendHandOvers();
    page.detectChanges();

    const order = within(page.ordersToPrepare()).getByRole('article');
    expect(page.queryAlert(order)).toBeInTheDocument();
    expect(page.queryHandOverWithoutCodeButton(order)).toBeInTheDocument();
  });

  it('says the minutes left to answer a request, as they pass', async () => {
    const now = at('11:42');
    const page = await openOnATradingDay(todaysOrders({ number: 14, answerBy: '11:52' }), now);
    expect(within(page.newOrders()).getByRole('article')).toHaveTextContent(/10 min/);

    now.isAt('11:49');
    page.detectChanges();

    expect(within(page.newOrders()).getByRole('article')).toHaveTextContent(/3 min/);
  });

  it('says when the customer cancelled an order', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 15, state: 'cancelled', cancelledAt: '11:47' }));

    expect(within(page.newOrders()).getByRole('article')).toHaveTextContent(/Annulée par le client à 11h47\./);
  });

  it('says an order left unanswered was refused at its deadline', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14, state: 'expired', answerBy: '11:52' }));

    expect(within(page.newOrders()).getByRole('article')).toHaveTextContent(/Sans réponse à 11h52 : refusée\./);
  });

  it.each(['collected', 'collected-without-code'])('says when an order %s was handed over', async (state) => {
    const page = await openOnATradingDay(todaysOrders({ number: 11, state, collectedAt: '11:58' }));

    expect(within(page.handedOver()).getByRole('article')).toHaveTextContent('11h58');
  });

  it('lists the orders handed over newest first', async () => {
    const page = await openOnATradingDay(
      todaysOrders({ number: 10, state: 'collected', collectedAt: '11:50' }, { number: 11, state: 'collected-without-code', collectedAt: '11:58' }),
    );

    expect(page.orderNumbers(page.handedOver())).toEqual(['11', '10']);
  });

  it('lists an order just handed over first under Remises, before its time is listed', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 10, state: 'collected', collectedAt: '11:50' }, { number: 12, state: 'paid' }));

    page.handOverWithoutCode(within(page.ordersToPrepare()).getByRole('article')).confirmHandOver();

    expect(page.orderNumbers(page.handedOver())).toEqual(['12', '10']);
  });

  it('keeps an order awaiting an answer whose payment Stripe released under Demandes, saying so, until the vendor says they understood', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14, state: 'released' }));

    expect(page.queryNewOrders()).toBeInTheDocument();
    const order = within(page.newOrders()).getByRole('article');
    expect(order).toHaveTextContent('Paiement annulé. Rien n’est débité.');
    expect(page.queryDismissButton(order)).toBeInTheDocument();
  });

  it('keeps an accepted order whose payment Stripe released under À préparer, saying so, until the vendor says they understood', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 13, state: 'released', acceptedAt: '11:40' }));

    expect(page.queryOrdersToPrepare()).toBeInTheDocument();
    const order = within(page.ordersToPrepare()).getByRole('article');
    expect(order).toHaveTextContent('Paiement annulé. Rien n’est débité.');
    expect(page.queryDismissButton(order)).toBeInTheDocument();
  });

  it('keeps an accepted order whose payment the bank refused under À préparer, alerting the vendor, until the vendor says they understood', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 13, state: 'unpaid', acceptedAt: '11:40' }));

    expect(page.queryOrdersToPrepare()).toBeInTheDocument();
    const order = within(page.ordersToPrepare()).getByRole('article');
    expect(within(order).getByRole('alert')).toHaveTextContent(/\S/);
    expect(page.queryDismissButton(order)).toBeInTheDocument();
  });

  it('counts only the orders still to prepare under À préparer', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 12, state: 'paid' }, { number: 13, state: 'released', acceptedAt: '11:40' }));

    expect(within(page.ordersToPrepare()).getByRole('heading', { level: 2 })).toHaveTextContent(/1$/);
  });

  it('keeps an order whose payment was captured by hand under Demandes, saying why it was refunded', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14, state: 'captured-by-hand' }));

    expect(page.queryNewOrders()).toBeInTheDocument();
    const order = within(page.newOrders()).getByRole('article');
    expect(order).toHaveTextContent('Encaissée depuis Stripe sans avoir été acceptée : remboursée.');
    expect(page.queryDismissButton(order)).toBeInTheDocument();
  });

  it('keeps an order withdrawn as the account stopped taking payments under Demandes, saying so', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14, state: 'withdrawn' }));

    expect(page.queryNewOrders()).toBeInTheDocument();
    const order = within(page.newOrders()).getByRole('article');
    expect(order).toHaveTextContent('Retirée : votre compte ne prend plus de paiements. Rien n’est débité.');
    expect(page.queryDismissButton(order)).toBeInTheDocument();
  });

  it('counts no order under À préparer while none is left to prepare', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 13, state: 'released', acceptedAt: '11:40' }));

    expect(within(page.ordersToPrepare()).getByRole('heading', { level: 2 })).toHaveTextContent(/0$/);
  });

  it('opens the keypad from Saisir un code', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 12, state: 'paid' }));
    expect(page.queryEnterCodeButton()).toBeInTheDocument();

    page.openKeypad();

    expect(page.queryKeypad()).toBeInTheDocument();
  });

  it('shows the digits typed in pairs', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 12, state: 'paid' }));
    page.openKeypad();
    expect(page.queryKey('1')).toBeInTheDocument();

    page.typeCode('12345');

    expect(page.codeTyped()).toHaveTextContent('12 34 5');
  });

  it('takes back the last digit typed on Effacer', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 12, state: 'paid' }));
    page.openKeypad().typeCode('123');
    expect(page.queryKey('Effacer')).toBeInTheDocument();

    page.erase();

    expect(page.codeTyped()).toHaveTextContent(/^12$/);
  });

  it('keeps the six digits, its keys disabled, and says the code is being checked until the answer comes', async () => {
    const orders = todaysOrders({ number: 12, state: 'paid' });
    orders.answerCodesLater();
    const page = await openOnATradingDay(orders);

    page.openKeypad().typeCode('123456');

    expect(page.codeTyped()).toHaveTextContent('12 34 56');
    expect(page.disabledKeys()).toBe(11);
    expect(page.saysTheCodeIsBeingChecked()).toBe(true);
  });

  const LEAS_CURRY = { number: 12, customerName: 'Léa', lines: [{ name: 'Curry de légumes', quantity: 1 }] };

  it('turns into a confirmation of the order a right code hands over, its first name and dishes, the keys gone', async () => {
    const orders = todaysOrders({ number: 12, state: 'paid' });
    orders.answeringCode('123456', { outcome: 'collected', order: LEAS_CURRY });
    const page = await openOnATradingDay(orders);

    page.openKeypad().typeCode('123456');

    const verdict = page.queryVerdictOn(12);
    expect(verdict).toHaveTextContent('Léa');
    expect(verdict).toHaveTextContent('1 × Curry de légumes');
    expect(page.queryKey('1')).toBeNull();
    expect(within(verdict as HTMLElement).getAllByRole('button')).toHaveLength(1);
  });

  it('closes on the confirmation’s button, and opens empty again', async () => {
    const orders = todaysOrders({ number: 12, state: 'paid' });
    orders.answeringCode('123456', { outcome: 'collected', order: LEAS_CURRY });
    const page = await openOnATradingDay(orders);
    page.openKeypad().typeCode('123456');

    page.leaveTheVerdictOn(12);
    await waitFor(() => expect(page.queryKeypad()).toBeNull());
    page.openKeypad();

    expect(page.queryVerdictOn(12)).toBeNull();
    expect(page.codeTyped()).toHaveTextContent(/^$/);
  });

  it('opens empty again once the confirmation was dismissed without its button', async () => {
    const orders = todaysOrders({ number: 12, state: 'paid' });
    orders.answeringCode('123456', { outcome: 'collected', order: LEAS_CURRY });
    const page = await openOnATradingDay(orders);
    page.openKeypad().typeCode('123456');

    await page.dismissKeypad();
    page.openKeypad();

    expect(page.queryVerdictOn(12)).toBeNull();
  });

  it('turns into a notice to check with the customer when the order was already handed over, the keys gone', async () => {
    const orders = todaysOrders({ number: 12, state: 'collected' });
    orders.answeringCode('123456', { outcome: 'already-collected', order: LEAS_CURRY });
    const page = await openOnATradingDay(orders);

    page.openKeypad().typeCode('123456');

    const verdict = page.queryVerdictOn(12) as HTMLElement;
    expect([verdict?.getAttribute('role'), page.queryKey('1')]).toEqual(['status', null]);
    expect(within(verdict).getAllByRole('button')).toHaveLength(1);
  });

  it.each(['refunded', 'disputed', 'forfeited'] as const)('turns into an alert not to hand over an order %s, the keys gone', async (outcome) => {
    const orders = todaysOrders({ number: 12, state: outcome });
    orders.answeringCode('123456', { outcome, order: LEAS_CURRY });
    const page = await openOnATradingDay(orders);

    page.openKeypad().typeCode('123456');

    const verdict = page.queryVerdictOn(12) as HTMLElement;
    expect([verdict?.getAttribute('role'), page.queryKey('1')]).toEqual(['alert', null]);
    expect(within(verdict).getAllByRole('button')).toHaveLength(1);
  });

  it('says the same code is being checked when typed again, never its earlier answer', async () => {
    const orders = todaysOrders({ number: 12, state: 'paid' });
    orders.answeringCode('123456', { outcome: 'collected', order: LEAS_CURRY });
    const page = await openOnATradingDay(orders);
    page.openKeypad().typeCode('123456').leaveTheVerdictOn(12);
    orders.answerCodesLater();

    page.openKeypad().typeCode('123456');

    expect([page.saysTheCodeIsBeingChecked(), page.queryVerdictOn(12)]).toEqual([true, null]);
  });

  it('says a code matches no paid order, its digits cleared, its keys live again', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 12, state: 'paid' }));

    page.openKeypad().typeCode('123456');

    expect(page.queryCodeAlert()).toBeInTheDocument();
    expect(page.codeTyped()).toHaveTextContent(/^$/);
    expect(page.disabledKeys()).toBe(0);
  });

  it('says too many codes were tried, the digits cleared', async () => {
    const orders = todaysOrders({ number: 12, state: 'paid' });
    orders.limitingCodes();
    const page = await openOnATradingDay(orders);

    page.openKeypad().typeCode('123456');

    expect(page.queryCodeAlert()).toBeInTheDocument();
    expect(page.codeTyped()).toHaveTextContent(/^$/);
  });

  it('says a code could not be checked, the digits cleared', async () => {
    const orders = todaysOrders({ number: 12, state: 'paid' });
    orders.goUnreachable();
    const page = await openOnATradingDay(orders);

    page.openKeypad().typeCode('123456');

    expect(page.queryCodeAlert()).toBeInTheDocument();
    expect(page.codeTyped()).toHaveTextContent(/^$/);
  });

  it('returns to the list once the keypad is closed', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 12, state: 'paid' }));
    page.openKeypad();
    expect(page.queryCloseKeypadButton()).toBeInTheDocument();

    page.closeKeypad();

    expect(page.queryKeypad()).toBeNull();
  });

  it('counts only the orders awaiting an answer under Demandes', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14 }, { number: 13, state: 'accepted' }));

    expect(within(page.newOrders()).getByRole('heading', { level: 2 })).toHaveTextContent(/1/);
  });

  it('lists the orders to prepare oldest accepted first, paid or not', async () => {
    const page = await openOnATradingDay(
      todaysOrders({ number: 11, state: 'paid', acceptedAt: '11:50' }, { number: 12, state: 'accepted', acceptedAt: '11:45' }, { number: 13, state: 'paid', acceptedAt: '11:55' }),
    );

    expect(page.orderNumbers(page.ordersToPrepare())).toEqual(['12', '11', '13']);
  });

  it('says no order has arrived yet, in place of the group of new orders', async () => {
    const page = await openOnATradingDay(todaysOrders());

    expect(page.queryNewOrders()).toBeNull();
    expect(within(page.ordersPanel()).getByRole('status')).toBeTruthy();
  });

  it('re-reads today’s orders as soon as the phone comes back to the screen', async () => {
    const orders = todaysOrders();
    const page = await openOnATradingDay(orders);
    orders.with('market-1', [listedOrder()]);

    page.leaveTab().comeBackToTab();

    expect(page.orders()).toHaveLength(1);
  });

  it('opens Commandes again when the phone comes back to the screen', async () => {
    const page = await openOnATradingDay(todaysOrders());
    page.openOtherActions().openDishes();

    page.leaveTab().comeBackToTab();

    expect(page.queryDishesDrawer()).toBeNull();
  });

  it('says so when today’s orders cannot be read', async () => {
    const orders = new FakeOrdersFacade();
    orders.goUnreachable();
    await openOnATradingDay(orders);

    expect(screen.getByRole('alert')).toBeTruthy();
  });

  const openWithBourguignon = (orders = new FakeOrdersFacade()): Promise<LiveScreenPageObject> =>
    LiveScreenPageObject.render({
      marketDays: arrived(day({ phase: 'trading', itemIds: ['item-1'] })),
      catalogue: catalogueOf(item('item-1', 'Bourguignon')),
      paymentAccount: takingOrders(),
      orders,
    });

  it('opens today’s dishes from the menu in its header, away from the orders', async () => {
    const page = await openWithBourguignon();
    expect(page.queryDish('Bourguignon')).toBeNull();

    page.openOtherActions().openDishes();

    expect(within(page.dishesDrawer()).getByRole('button', { name: 'Bourguignon' })).toBeInTheDocument();
  });

  it('says of a dish, before it is marked sold out, how many waiting orders naming it would be refused', async () => {
    const bourguignon = [{ name: 'Bourguignon', quantity: 1, dishId: 'item-1' }];
    const page = await openWithBourguignon(
      todaysOrders(
        { orderId: 'order-14', number: 14, lines: bourguignon },
        { orderId: 'order-15', number: 15, lines: bourguignon },
        { orderId: 'order-16', number: 16, state: 'accepted', acceptedAt: '11:45', lines: bourguignon },
      ),
    );

    page.openOtherActions().openDishes();

    expect(within(page.dishesDrawer()).getByRole('button', { name: 'Bourguignon' })).toHaveAccessibleDescription(/\b2\b/);
  });

  it('counts in the menu the dishes sold out', async () => {
    const page = await openWithBourguignon();

    page.openOtherActions().openDishes().markSoldOut('Bourguignon').backToTheOrders();

    expect(page.openOtherActions().dishesButton()).toHaveTextContent(/1/);
  });

  it('counts the new orders on the way back to them from the dishes', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14 }, { number: 15 }));

    page.openOtherActions().openDishes();

    expect(page.ordersButton()).toHaveTextContent(/2/);
  });

  it('counts nothing on the way back to the orders while none is new', async () => {
    const page = await openOnATradingDay(todaysOrders());

    page.openOtherActions().openDishes();

    expect(page.ordersButton()).not.toHaveTextContent(/\d/);
  });

  it('opens the menu’s editor from the menu in its header, and not from beside the dishes', async () => {
    const page = await openWithBourguignon();

    page.openOtherActions();
    expect(page.queryEditMenuLink()).toHaveAttribute('href', '/dashboard/market/market-1/2026-08-15/menu');

    page.openDishes();
    expect(within(page.dishesDrawer()).queryByRole('link')).toBeNull();
  });

  it('closes the menu in its header once the dishes are opened from it', async () => {
    const page = await openWithBourguignon();

    page.openOtherActions().openDishes();

    expect(page.queryCloseStandButton()).toBeNull();
  });

  it('names the day it is standing in', async () => {
    await LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'due' })) });

    expect(screen.getByRole('heading', { name: /samedi 15 août/i })).toBeTruthy();
    expect(screen.getByText(/Marché de la Croix-Rousse/)).toBeTruthy();
  });

  it("lists the day's menu, not the whole catalogue", async () => {
    await LiveScreenPageObject.render({
      marketDays: arrived(day({ phase: 'due', itemIds: ['item-3', 'item-1'] })),
      catalogue: catalogueOf(item('item-1', 'Bourguignon'), item('item-2', 'Rôti'), item('item-3', 'Tatin')),
    });

    expect(screen.getByText('Bourguignon')).toBeTruthy();
    expect(screen.getByText('Tatin')).toBeTruthy();
    expect(screen.queryByText('Rôti')).toBeNull();
  });

  it('says so when the day is not today', async () => {
    await LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'future', itemIds: ['item-1'] })) });

    expect(screen.getByText(/ce marché n.a pas lieu aujourd.hui/i)).toBeTruthy();
    expect(screen.queryByText('Bourguignon')).toBeNull();
  });

  it('says so when the day is unknown', async () => {
    const marketDays = new FakeMarketDayFacade();
    marketDays.day.set({ status: 'missing' });
    await LiveScreenPageObject.render({ marketDays });

    expect(screen.getByText(/ce marché n.a pas lieu aujourd.hui/i)).toBeTruthy();
  });

  it('says the market could not be loaded when the day failed to arrive', async () => {
    const marketDays = new FakeMarketDayFacade();
    marketDays.day.set({ status: 'failed' });
    await LiveScreenPageObject.render({ marketDays });

    expect(screen.getByText("Le marché n'a pas pu être chargé.")).toBeInTheDocument();
    expect(screen.queryByText(/pas lieu aujourd'hui/i)).toBeNull();
  });

  it('says the market could not be loaded when the catalogue failed to arrive', async () => {
    const marketDays = arrived(day({ phase: 'trading', itemIds: ['item-1'] }));
    const catalogue = catalogueOf();
    catalogue.failed.set(true);
    await LiveScreenPageObject.render({ marketDays, catalogue });

    expect(screen.getByText("Le marché n'a pas pu être chargé.")).toBeInTheDocument();
  });

  it('asks for the day and the catalogue again when the vendor retries', async () => {
    const marketDays = new FakeMarketDayFacade();
    marketDays.day.set({ status: 'failed' });
    const catalogue = catalogueOf();
    const page = await LiveScreenPageObject.render({ marketDays, catalogue });
    marketDays.loadedDays = [];
    catalogue.loaded = false;

    page.retry();

    expect(marketDays.loadedDays).toHaveLength(1);
    expect(catalogue.loaded).toBe(true);
  });

  it('asks for the one day it stands on, not the list', async () => {
    const marketDays = new FakeMarketDayFacade();
    await LiveScreenPageObject.render({ marketDays });

    expect(marketDays.loadedDays).toEqual([{ marketId: 'market-1', date: '2026-08-15' }]);
    expect(marketDays.loaded).toBe(false);
  });

  const aLiveDay = (soldOutItemIds: string[] = [], overrides: Partial<MarketDayView> = {}) => ({
    marketDays: arrived(day({ phase: 'due', itemIds: ['item-1', 'item-2'], soldOutItemIds, ...overrides })),
    catalogue: catalogueOf(item('item-1', 'Bourguignon'), item('item-2', 'Tatin')),
  });

  it('marks a dish sold out with one tap, the row moving as the receipt', async () => {
    const { marketDays, catalogue } = aLiveDay();
    const page = await LiveScreenPageObject.render({ marketDays, catalogue });

    page.markSoldOut('Bourguignon');

    expect(marketDays.availabilityChanges).toEqual([
      { marketId: 'market-1', date: '2026-08-15', itemId: 'item-1', soldOut: true },
    ]);
    expect(page.soldOutDish('Bourguignon')).toBeTruthy();
  });

  it('restores a dish with a tap inside the épuisé group', async () => {
    const { marketDays, catalogue } = aLiveDay(['item-2']);
    const page = await LiveScreenPageObject.render({ marketDays, catalogue });

    page.restore('Tatin');

    expect(marketDays.availabilityChanges).toEqual([
      { marketId: 'market-1', date: '2026-08-15', itemId: 'item-2', soldOut: false },
    ]);
    expect(page.querySoldOutGroup()).toBeNull();
  });

  it('keeps a dish marked sold out in its place in the menu, its switch off, the others’ on', async () => {
    const page = await LiveScreenPageObject.render({
      marketDays: arrived(day({ phase: 'due', itemIds: ['item-1', 'item-2', 'item-3'] })),
      catalogue: catalogueOf(item('item-1', 'Bourguignon'), item('item-2', 'Tatin'), item('item-3', 'Clafoutis')),
    });

    page.markSoldOut('Tatin');

    expect(page.menuSwitches()).toEqual([
      { dish: 'Bourguignon', onSale: true },
      { dish: 'Tatin', onSale: false },
      { dish: 'Clafoutis', onSale: true },
    ]);
  });

  it('splits the rows: sold-out dishes sit in the épuisé group, not the active list', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay(['item-1']));

    expect(page.soldOutDish('Bourguignon')).toBeTruthy();
    expect(page.querySoldOutDish('Tatin')).toBeNull();
  });

  it('keeps the épuisé group off the screen while everything is available', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay());

    expect(page.querySoldOutGroup()).toBeNull();
  });

  it('announces the move', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay());

    page.markSoldOut('Bourguignon');
    expect(screen.getByText('Bourguignon épuisé')).toBeTruthy();

    page.restore('Bourguignon');
    expect(screen.getByText('Bourguignon disponible')).toBeTruthy();
  });

  it('says the day’s phase in its header', async () => {
    const page = await LiveScreenPageObject.render({
      marketDays: arrived(day({ phase: 'trading', itemIds: ['item-1', 'item-2'] })),
      catalogue: catalogueOf(item('item-1', 'Bourguignon'), item('item-2', 'Tatin')),
    });

    expect(page.header()).toHaveTextContent(/en direct/i);
  });

  it('moves focus with the row it moved', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay());

    page.markSoldOut('Bourguignon');

    await waitFor(() => expect(page.soldOutDish('Bourguignon')).toHaveFocus());
  });

  it('closes the stand with a tap at the foot', async () => {
    const { marketDays, catalogue } = aLiveDay([], { phase: 'trading' });
    const page = await LiveScreenPageObject.render({ marketDays, catalogue });

    page.closeStand();

    expect(marketDays.closures).toEqual([{ marketId: 'market-1', date: '2026-08-15', closed: true }]);
  });

  it('says the stand is closed and offers to reopen it', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'trading', closed: true }));

    expect(screen.getByText('Stand fermé')).toBeTruthy();
    expect(screen.getByText('Vos clients ne voient plus ce marché.')).toBeTruthy();
    expect(page.reopenStandButton()).toBeTruthy();
    expect(page.queryCloseStandButton()).toBeNull();
  });

  it('reopens the stand with a tap on Rouvrir', async () => {
    const { marketDays, catalogue } = aLiveDay([], { phase: 'trading', closed: true });
    const page = await LiveScreenPageObject.render({ marketDays, catalogue });

    page.reopenStand();

    expect(marketDays.closures).toEqual([{ marketId: 'market-1', date: '2026-08-15', closed: false }]);
  });

  it('keeps the editor reachable with a discreet link', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'trading' }));

    expect(page.editMenuLink().getAttribute('href')).toBe('/dashboard/market/market-1/2026-08-15/menu');
  });

  it('takes the editor link away once the stand is closed', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'trading', closed: true }));

    expect(page.queryEditMenuLink()).toBeNull();
  });

  it('takes the editor link away once the market is over', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'over' }));

    expect(page.queryEditMenuLink()).toBeNull();
  });

  // Asserted as disabled rather than by clicking: fireEvent dispatches straight to the listener,
  // where a browser suppresses activation entirely.
  it.each([
    ['closed early', { phase: 'trading', closed: true }],
    ['called off before the market opened', { phase: 'due', closed: true, calledOff: true }],
  ] as const)('shows no dishes on a stall %s, sold out or not', async (_how, shut) => {
    const page = await LiveScreenPageObject.render(aLiveDay(['item-2'], shut));

    expect(page.queryDish('Bourguignon')).toBeNull();
    expect(page.querySoldOutGroup()).toBeNull();
  });

  it('asks again when the tab comes back', async () => {
    const { marketDays, catalogue } = aLiveDay([], { phase: 'trading' });
    const page = await LiveScreenPageObject.render({ marketDays, catalogue });

    page.comeBackToTab();

    expect(marketDays.loadedDays).toHaveLength(2);
  });

  it('does not ask again when the tab is left', async () => {
    const { marketDays, catalogue } = aLiveDay([], { phase: 'trading' });
    const page = await LiveScreenPageObject.render({ marketDays, catalogue });

    page.leaveTab();

    expect(marketDays.loadedDays).toHaveLength(1);
  });

  it('offers neither close nor call-off once the clock has ended the day', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'over' }));

    expect(page.queryCloseStandButton()).toBeNull();
    expect(page.queryCallOffButton()).toBeNull();
  });

  it('shows no dishes once the market is over, sold out or not', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay(['item-2'], { phase: 'over' }));

    expect(page.queryDish('Bourguignon')).toBeNull();
    expect(page.querySoldOutGroup()).toBeNull();
  });

  it('says the market is over once the clock has ended the day', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'over' }));

    expect(page.queryEndedHeading()).toBeInTheDocument();
  });

  it.each([
    ['while the market is running', { phase: 'trading' }],
    ['on a stall closed early, whose market is still running', { phase: 'trading', closed: true }],
  ] as const)('does not say the market is over %s', async (_when, running) => {
    const page = await LiveScreenPageObject.render(aLiveDay([], running));

    expect(page.queryEndedHeading()).toBeNull();
  });

  it('offers the bilan once the market is over', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'over' }));

    expect(page.bilanLink().getAttribute('href')).toBe('/dashboard/market/market-1/2026-08-15/bilan');
  });

  it.each([
    ['once the market is over', { phase: 'over' }],
    ['on a stall closed early', { phase: 'trading', closed: true }],
  ] as const)('says the bilan is done %s and every dish on the menu was judged, offering to see it again', async (_when, ended) => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { ...ended, outcomes: { 'item-1': 'did_well', 'item-2': 'sold_out' } }));

    expect(page.queryBilanLink()).toBeNull();
    expect(page.queryReviewBilanLink()).toHaveAttribute('href', '/dashboard/market/market-1/2026-08-15/bilan');
  });

  it('still offers the bilan while a dish on the menu is left to judge', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'over', outcomes: { 'item-1': 'did_well' } }));

    expect(page.queryBilanLink()).toBeInTheDocument();
    expect(page.queryReviewBilanLink()).toBeNull();
  });

  it('still offers the bilan of a market over with no dish on its menu', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'over', itemIds: [] }));

    expect(page.queryBilanLink()).toBeInTheDocument();
  });

  it('leads back to the dashboard from under the word that the market is over', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'over' }));

    expect(page.dashboardLinks()).toHaveLength(2);
  });

  it('offers the bilan on a stand the vendor closed early', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'trading', closed: true }));

    expect(page.bilanLink()).toBeTruthy();
    expect(page.reopenStandButton()).toBeTruthy();
  });

  it('offers no bilan on a stand called off before the market opened', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'due', closed: true, calledOff: true }));

    expect(page.queryBilanLink()).toBeNull();
    expect(page.reopenStandButton()).toBeTruthy();
  });

  it('offers no bilan while the stand is still open', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'trading' }));

    expect(page.queryBilanLink()).toBeNull();
  });

  it('offers no reopen once the clock has ended the day', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'over', closed: true }));

    expect(page.queryReopenStandButton()).toBeNull();
  });

  it('offers the call-off before the market starts', async () => {
    const { marketDays, catalogue } = aLiveDay();
    const page = await LiveScreenPageObject.render({ marketDays, catalogue });

    page.callOff();

    expect(marketDays.closures).toEqual([{ marketId: 'market-1', date: '2026-08-15', closed: true }]);
    expect(page.queryCloseStandButton()).toBeNull();
  });

  it('swaps the verb for Fermer le stand once the market is running', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'trading' }));

    expect(page.closeStandButton()).toBeTruthy();
    expect(page.queryCallOffButton()).toBeNull();
  });

  it('offers the call-off with no menu at all', async () => {
    const page = await LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'due' })) });

    expect(page.callOffButton()).toBeTruthy();
  });

  it('offers Pause in its header while the day takes orders', async () => {
    const page = await openOnATradingDay(new FakeOrdersFacade());

    expect(page.queryPauseButton()?.closest('header')).toBeInTheDocument();
  });

  it.each([
    ['before the market opens', day({ phase: 'due' }), takingOrders()],
    ['shut by hand', day({ phase: 'trading', closed: true }), takingOrders()],
    ['while the account takes no payments', day({ phase: 'trading' }), new FakePaymentAccountFacade()],
  ])('offers no Pause while the day takes no orders, %s', async (_, view, paymentAccount) => {
    const page = await LiveScreenPageObject.render({ marketDays: arrived(view), paymentAccount });

    expect(page.queryPauseButton()).toBeNull();
  });

  it('offers, in the menu, to push back the start of orders before the market opens', async () => {
    const page = await LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'due' })), paymentAccount: takingOrders() });

    page.openOtherActions();

    expect(page.queryLateOpeningEntry()).toBeInTheDocument();
  });

  it.each([
    ['once the market trades', day({ phase: 'trading' }), takingOrders()],
    ['while the account takes no payments', day({ phase: 'due' }), new FakePaymentAccountFacade()],
  ])('offers no pushing back of the start of orders %s', async (_, view, paymentAccount) => {
    const page = await LiveScreenPageObject.render({ marketDays: arrived(view), paymentAccount, orders: todaysOrders({ number: 1, state: 'paid' }) });

    page.openOtherActions();

    expect(page.queryLateOpeningEntry()).toBeNull();
  });

  it('opens the late opening’s sheet from the menu, on a quarter of an hour after the market’s opening, whatever the phone’s time', async () => {
    const page = await openBeforeTheMarket();

    page.openLateOpening();

    expect(page.queryLateOpeningSheet()).toBeInTheDocument();
    expect(page.lateOpeningAtATime()).toBeChecked();
    expect(page.lateOpeningTime()).toHaveTextContent('8h15');
  });

  it('steps the late opening by 5 minutes, never sooner than 5 minutes after the market’s opening', async () => {
    const page = await openBeforeTheMarket();
    page.openLateOpening();

    page.openOrdersLater();
    expect(page.lateOpeningTime()).toHaveTextContent('8h20');

    page.openOrdersSooner().openOrdersSooner().openOrdersSooner();
    expect(page.lateOpeningTime()).toHaveTextContent('8h05');
    expect(page.openOrdersSoonerButton()).toBeDisabled();
  });

  it('sends, on Confirmer, a pause of the minutes chosen after the market’s opening, the sheet closing', async () => {
    const orders = new FakeOrdersFacade();
    const page = await openBeforeTheMarket(orders);

    page.openLateOpening().openOrdersLater().confirmLateOpening();

    expect(orders.pauses()).toEqual([{ marketId: 'market-1', minutes: 20 }]);
    expect(page.queryLateOpeningSheet()).toBeNull();
  });

  it('sends a pause with no end once an opening by hand is chosen', async () => {
    const orders = new FakeOrdersFacade();
    const page = await openBeforeTheMarket(orders);
    page.openLateOpening();
    expect(page.queryOpenOrdersByHand()).toBeInTheDocument();

    page.openOrdersByHand().confirmLateOpening();

    expect(orders.pauses()).toEqual([{ marketId: 'market-1', minutes: undefined }]);
  });

  it('closes the late opening’s sheet on Annuler, sending nothing', async () => {
    const orders = new FakeOrdersFacade();
    const page = await openBeforeTheMarket(orders);
    page.openLateOpening();
    expect(page.queryCancelLateOpening()).toBeInTheDocument();

    page.cancelLateOpening();

    expect(orders.pauses()).toEqual([]);
    expect(page.queryLateOpeningSheet()).toBeNull();
  });

  it('says, before the market opens, from when a late opening lets orders in, offering to modify it where a pause offers to resume', async () => {
    const page = await openBeforeTheMarket(heldUntilAQuarterPastEight());

    expect(page.queryLateOpeningBanner()).toHaveTextContent('8h15');
    expect(page.queryPauseBanner()).toBeNull();
    expect(page.queryModifyLateOpening()).toBeInTheDocument();

    page.modifyLateOpening();

    expect(page.queryLateOpeningSheet()).toBeInTheDocument();
  });

  it('restores the normal time from the sheet of a late opening already set, sending the resumption, the sheet closing', async () => {
    const orders = heldUntilAQuarterPastEight();
    const page = await openBeforeTheMarket(orders);
    page.modifyLateOpening();
    expect(page.queryRestoreNormalTime()).toBeInTheDocument();

    page.restoreNormalTime();

    expect(orders.resumptions()).toEqual([{ marketId: 'market-1' }]);
    expect(page.queryLateOpeningSheet()).toBeNull();
  });

  it('offers no restoring of the normal time while no late opening is set', async () => {
    const page = await openBeforeTheMarket();

    page.openLateOpening();

    expect(page.queryRestoreNormalTime()).toBeNull();
  });

  it('offers, once the market has opened with a late opening still holding orders, to open them now, sending the resumption', async () => {
    const orders = heldUntilAQuarterPastEight();

    const page = await openOnATradingDay(orders, at('08:05'));

    expect(page.queryLateOpeningBanner()).toHaveTextContent('8h15');
    expect(page.queryPauseBanner()).toBeNull();
    expect(page.queryOpenOrdersNow()).toBeInTheDocument();

    page.openOrdersNow();

    expect(orders.resumptions()).toEqual([{ marketId: 'market-1' }]);
  });

  it('opens the pause’s sheet from Pause, for 15 minutes from the phone’s time', async () => {
    const page = await openOnATradingDay(new FakeOrdersFacade(), at('11:50'));

    page.openPause();

    expect(page.queryPauseSheet()).toBeInTheDocument();
    expect(page.pauseFor()).toBeChecked();
    expect(page.pauseMinutes()).toHaveTextContent('15');
    expect(page.pauseFor()).toHaveAccessibleDescription(/12h05/);
  });

  it('steps the pause by 5 minutes, never below 5', async () => {
    const page = await openOnATradingDay(new FakeOrdersFacade(), at('11:50'));
    page.openPause();

    page.lengthenPause().lengthenPause();
    expect(page.pauseMinutes()).toHaveTextContent('25');
    expect(page.pauseFor()).toHaveAccessibleDescription(/12h15/);

    page.shortenPause().shortenPause().shortenPause().shortenPause().shortenPause();
    expect(page.pauseFor()).toHaveAccessibleDescription(/11h55/);
  });

  it('stops the pause’s stepper at the day’s end time, the pause lasting to the end of the market', async () => {
    const page = await openOnATradingDay(new FakeOrdersFacade(), at('12:40'));
    page.openPause();

    page.lengthenPause().lengthenPause().lengthenPause();

    expect(page.pauseMinutes()).toHaveTextContent('20');
    expect(page.pauseFor()).toHaveAccessibleDescription(/fin du marché/);
  });

  it('sends the minutes chosen on Mettre en pause, the sheet closing', async () => {
    const orders = new FakeOrdersFacade();
    const page = await openOnATradingDay(orders, at('11:50'));
    page.openPause().lengthenPause();
    expect(page.queryConfirmPauseButton()).toBeInTheDocument();

    page.confirmPause();

    expect(orders.pauses()).toEqual([{ marketId: 'market-1', minutes: 20 }]);
    expect(page.queryPauseSheet()).toBeNull();
  });

  it('sends a pause with no end once a resumption by hand is chosen', async () => {
    const orders = new FakeOrdersFacade();
    const page = await openOnATradingDay(orders, at('11:50'));
    page.openPause();
    expect(page.queryPauseUntilResumed()).toBeInTheDocument();

    page.pauseUntilResumed().confirmPause();

    expect(orders.pauses()).toEqual([{ marketId: 'market-1', minutes: undefined }]);
  });

  it('sends a pause to the day’s end once the end of the market is chosen', async () => {
    const orders = new FakeOrdersFacade();
    const page = await openOnATradingDay(orders, at('11:50'));
    page.openPause();
    expect(page.queryPauseUntilDayEnd()).toBeInTheDocument();

    page.pauseUntilDayEnd().confirmPause();

    expect(orders.pauses()).toEqual([{ marketId: 'market-1', until: 'day-end' }]);
  });

  it('closes the pause’s sheet on Annuler, sending nothing', async () => {
    const orders = new FakeOrdersFacade();
    const page = await openOnATradingDay(orders);
    page.openPause();

    page.cancelPause();

    expect(page.queryPauseSheet()).toBeNull();
    expect(orders.pauses()).toEqual([]);
  });

  it('says a paused day’s orders are paused until their end, offering Reprendre in place of Pause', async () => {
    const page = await openOnATradingDay(pausedUntilNoon(), at('11:50'));

    expect(page.queryPauseBanner()).toHaveTextContent('en pause jusqu’à 12h');
    expect(page.queryResumeButton()).toBeInTheDocument();
    expect(page.queryPauseButton()).toBeNull();
  });

  it('says a pause that runs to the market’s end is the end of orders, where a shorter one is a pause, Reprendre offered for both', async () => {
    const orders = new FakeOrdersFacade();
    orders.pausing('market-1', { kind: 'timed', since: '2026-08-15T09:00:00.000Z', until: '2026-08-15T11:00:00.000Z' });
    orders.loadOnlineOrdersPause('market-1');

    const page = await openOnATradingDay(orders, at('11:50'));

    expect(page.queryOrdersEndedBanner()).toBeInTheDocument();
    expect(page.queryPauseBanner()).toBeNull();
    expect(page.queryResumeButton()).toBeInTheDocument();
  });

  it('says the orders of a pause until resumed are paused, with no end', async () => {
    const page = await openOnATradingDay(pausedUntilResumed());

    expect(page.queryPauseBanner()).not.toHaveTextContent('jusqu’à');
  });

  it('sends a resumption on Reprendre', async () => {
    const orders = pausedUntilResumed();
    const page = await openOnATradingDay(orders);

    page.resume();

    expect(orders.resumptions()).toEqual([{ marketId: 'market-1' }]);
  });

  it('takes a timed pause’s word away once the phone’s clock reaches its end, Pause back', async () => {
    const now = at('11:59');
    const page = await openOnATradingDay(pausedUntilNoon(), now);
    expect(page.queryPauseBanner()).toBeInTheDocument();

    now.isAt('12:00');
    page.detectChanges();

    expect(page.queryPauseBanner()).toBeNull();
    expect(page.queryPauseButton()).toBeInTheDocument();
  });

  it('says the orders are paused beside blocked payments, once the account stops taking them', async () => {
    const page = await LiveScreenPageObject.render({
      marketDays: arrived(day({ phase: 'trading' })),
      orders: pausedUntilResumed(todaysOrders({ number: 12, state: 'paid' })),
    });

    expect(page.queryPaymentsBlocked()).toBeInTheDocument();
    expect(page.queryPauseBanner()).toBeInTheDocument();
  });

  it('greys out + once the pause lasts to the end of the market', async () => {
    const page = await openOnATradingDay(new FakeOrdersFacade(), at('12:40'));
    page.openPause();

    page.lengthenPause();

    expect(page.lengthenPauseButton()).toBeDisabled();
  });

  it('greys out – once the pause is down to 5 minutes', async () => {
    const page = await openOnATradingDay(new FakeOrdersFacade(), at('11:50'));
    page.openPause();

    page.shortenPause().shortenPause();

    expect(page.shortenPauseButton()).toBeDisabled();
  });

  it('lists a row per variant of a dish with variants, named after the dish, in the dish’s order', async () => {
    const page = await LiveScreenPageObject.render({
      marketDays: arrived(day({ phase: 'due', itemIds: ['item-1'] })),
      catalogue: catalogueOf(samoussas()),
    });

    const six = page.queryDish('Samoussas · 6 pièces');
    const twelve = page.queryDish('Samoussas · 12 pièces');
    expect(six).toBeInTheDocument();
    expect(six?.compareDocumentPosition(twelve as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('lists only the formats of a dish that the day’s menu offers', async () => {
    const marketDays = arrived(day({ phase: 'due', itemIds: ['item-1'], leftOffVariantIds: { 'item-1': ['twelve'] } }));
    const page = await LiveScreenPageObject.render({ marketDays, catalogue: catalogueOf(samoussas()) });

    expect(page.queryDish('Samoussas · 6 pièces')).toBeInTheDocument();
    expect(page.queryDish('Samoussas · 12 pièces')).toBeNull();
  });

  it('marks a variant sold out with one tap, its row moving under Épuisés, the dish’s other variants staying', async () => {
    const marketDays = arrived(day({ phase: 'due', itemIds: ['item-1'] }));
    const page = await LiveScreenPageObject.render({ marketDays, catalogue: catalogueOf(samoussas()) });

    page.markSoldOut('Samoussas · 6 pièces');

    expect(marketDays.variantAvailabilityChanges).toEqual([
      { marketId: 'market-1', date: '2026-08-15', itemId: 'item-1', variantId: 'six', soldOut: true },
    ]);
    expect(page.querySoldOutDish('Samoussas · 6 pièces')).toBeInTheDocument();
    expect(page.querySoldOutDish('Samoussas · 12 pièces')).toBeNull();
  });

  it('restores a sold-out variant with a tap inside the épuisé group', async () => {
    const marketDays = arrived(day({ phase: 'due', itemIds: ['item-1'], soldOutVariantIds: { 'item-1': ['six'] } }));
    const page = await LiveScreenPageObject.render({ marketDays, catalogue: catalogueOf(samoussas()) });

    page.restore('Samoussas · 6 pièces');

    expect(marketDays.variantAvailabilityChanges).toEqual([
      { marketId: 'market-1', date: '2026-08-15', itemId: 'item-1', variantId: 'six', soldOut: false },
    ]);
    expect(page.querySoldOutGroup()).toBeNull();
  });

  it('opens a variant the day reports sold out under Épuisés, the dish’s other variants staying', async () => {
    const page = await LiveScreenPageObject.render({
      marketDays: arrived(day({ phase: 'due', itemIds: ['item-1'], soldOutVariantIds: { 'item-1': ['twelve'] } })),
      catalogue: catalogueOf(samoussas()),
    });

    expect(page.querySoldOutDish('Samoussas · 12 pièces')).toBeInTheDocument();
    expect(page.querySoldOutDish('Samoussas · 6 pièces')).toBeNull();
  });

  it('moves focus with the variant’s row, announcing the move', async () => {
    const page = await LiveScreenPageObject.render({
      marketDays: arrived(day({ phase: 'due', itemIds: ['item-1'] })),
      catalogue: catalogueOf(samoussas()),
    });

    page.markSoldOut('Samoussas · 6 pièces');

    await waitFor(() => expect(page.querySoldOutDish('Samoussas · 6 pièces')).toHaveFocus());
    expect(screen.getByText('Samoussas · 6 pièces épuisé')).toBeTruthy();
  });

  it('greys out Fermer le stand while an order awaits an answer, described by a notice naming it', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14, state: 'awaiting-answer' }));
    page.openOtherActions();

    expect(page.closeStandButton()).toBeDisabled();
    expect(page.closeStandButton()).toHaveAccessibleDescription(/n°\s14/);
  });

  it('names the orders to hand over in the notice, offering to open the vendor’s Stripe', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 12, state: 'paid' }, { orderId: 'o13', number: 13, state: 'accepted', acceptedAt: '11:36' }));
    page.openOtherActions();

    expect(page.closeStandButton()).toBeDisabled();
    expect(page.closeStandButton()).toHaveAccessibleDescription(/n°\s12.*n°\s13/);
    expect(page.queryCloseStandStripeButton()).toBeInTheDocument();
  });

  it('offers no Stripe in the notice without an order to hand over', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14, state: 'awaiting-answer' }));
    page.openOtherActions();

    expect(page.closeStandButton()).toHaveAccessibleDescription(/n°\s14/);
    expect(page.queryCloseStandStripeButton()).toBeNull();
  });

  it('opens the vendor’s Stripe from the notice', async () => {
    const paymentAccount = takingOrders();
    const page = await LiveScreenPageObject.render({
      marketDays: arrived(day({ phase: 'trading' })),
      paymentAccount,
      orders: todaysOrders({ number: 12, state: 'paid' }),
    });

    page.openOtherActions().openStripeToRefund();

    expect(paymentAccount.openingStripe()).toBe(true);
  });

  it('keeps closing the stall behind a menu in its header, away from the orders', async () => {
    const page = await openOnATradingDay(todaysOrders());

    expect(page.queryCloseStandButton()).not.toBeInTheDocument();

    page.openOtherActions();

    expect(page.queryCloseStandButton()).toBeEnabled();
  });

  it('leaves Fermer le stand live once the list is clear, orders handed over or awaiting Vu included', async () => {
    const page = await openOnATradingDay(
      todaysOrders({ number: 12, state: 'collected', collectedAt: '11:50' }, { orderId: 'o13', number: 13, state: 'released', acceptedAt: '11:36' }),
    );
    page.openOtherActions();

    expect(page.closeStandButton()).toBeEnabled();
    expect(page.closeStandButton()).not.toHaveAccessibleDescription();
  });

  it('offers the order sound’s switch while the day takes orders', async () => {
    const page = await openOnATradingDay(new FakeOrdersFacade());

    expect(page.querySoundSwitch()).toBeInTheDocument();
  });

  it.each([
    ['before the market opens', day({ phase: 'due' }), takingOrders()],
    ['shut by hand', day({ phase: 'trading', closed: true }), takingOrders()],
    ['while the account takes no payments', day({ phase: 'trading' }), new FakePaymentAccountFacade()],
  ])('offers no sound switch while the day takes no orders, %s', async (_, view, paymentAccount) => {
    const page = await LiveScreenPageObject.render({ marketDays: arrived(view), paymentAccount });

    expect(page.querySoundSwitch()).toBeNull();
  });

  it('keeps the sound switch while orders are paused', async () => {
    const page = await openOnATradingDay(pausedUntilResumed());

    expect(page.querySoundSwitch()).toBeInTheDocument();
  });

  it('warns that the sound is not armed until the screen is first touched', async () => {
    const page = await openHearing(awaitingTheFirstTouch());

    expect(page.querySoundSwitch()).toHaveAccessibleDescription();
  });

  it('warns of nothing once the sound is armed', async () => {
    const sound = awaitingTheFirstTouch();
    const page = await openHearing(sound);

    sound.arm();
    page.detectChanges();

    expect(page.querySoundSwitch()).not.toHaveAccessibleDescription();
  });

  it('mutes the order sound at its switch', async () => {
    const sound = new FakeOrderSound();
    const page = await openHearing(sound);

    page.switchSound();

    expect(sound.isMuted()()).toBe(true);
  });

  it('unmutes a muted order sound at its switch', async () => {
    const sound = muted();
    const page = await openHearing(sound);

    page.switchSound();

    expect(sound.isMuted()()).toBe(false);
  });

  it('warns of nothing while the order sound is muted, armed or not', async () => {
    const page = await openHearing(muted(awaitingTheFirstTouch()));

    expect(page.querySoundSwitch()).not.toHaveAccessibleDescription();
  });

  it('keeps the phone’s screen awake while it shows and the order sound is on', async () => {
    const wakeLock = new FakeScreenWakeLock();

    await openHearing(new FakeOrderSound(), wakeLock);

    expect(wakeLock.keepsAwake()).toBe(true);
  });

  it('leaves the phone’s screen to sleep while the order sound is muted', async () => {
    const wakeLock = new FakeScreenWakeLock();

    await openHearing(muted(), wakeLock);

    expect(wakeLock.keepsAwake()).toBe(false);
  });

  it('lets the phone’s screen sleep once the order sound is muted', async () => {
    const wakeLock = new FakeScreenWakeLock();
    const page = await openHearing(new FakeOrderSound(), wakeLock);

    page.switchSound();

    expect(wakeLock.keepsAwake()).toBe(false);
  });

  it('keeps the phone’s screen awake again once the order sound is unmuted', async () => {
    const wakeLock = new FakeScreenWakeLock();
    const page = await openHearing(muted(), wakeLock);

    page.switchSound();

    expect(wakeLock.keepsAwake()).toBe(true);
  });

  it('lets the phone’s screen sleep once the vendor leaves the live screen', async () => {
    const wakeLock = new FakeScreenWakeLock();
    const page = await openHearing(new FakeOrderSound(), wakeLock);

    page.leave();

    expect(wakeLock.keepsAwake()).toBe(false);
  });

  it('keeps the phone’s screen awake again when the app comes back to the foreground', async () => {
    const wakeLock = new FakeScreenWakeLock();
    const page = await openHearing(new FakeOrderSound(), wakeLock);
    wakeLock.release();

    page.comeBackToTab();

    expect(wakeLock.keepsAwake()).toBe(true);
  });

  it('leaves the phone’s screen to sleep on coming back while the order sound is muted', async () => {
    const wakeLock = new FakeScreenWakeLock();
    const page = await openHearing(muted(), wakeLock);

    page.comeBackToTab();

    expect(wakeLock.keepsAwake()).toBe(false);
  });

  it('warns to keep the screen on where the phone cannot keep it awake', async () => {
    const page = await openHearing(new FakeOrderSound(), unableToKeepAwake());

    expect(page.querySoundSwitch()).toHaveAccessibleDescription();
  });

  it('warns of nothing on such a phone while the order sound is muted', async () => {
    const page = await openHearing(muted(), unableToKeepAwake());

    expect(page.querySoundSwitch()).not.toHaveAccessibleDescription();
  });

  describe('on a wide screen', () => {
    const openWide = (orders = new FakeOrdersFacade(), now: Now = at('00:00')): Promise<LiveScreenPageObject> =>
      LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'trading' })), paymentAccount: takingOrders(), orders, now, viewport: new FakeViewport().widen() });

    it('shows a board of the orders to prepare in place of its list', async () => {
      const page = await openWide();

      expect(page.queryBoard()).toBeInTheDocument();
      expect(page.queryOrdersPanel()).toBeNull();
    });

    it('lists the accepted orders on its board as tickets, the oldest accepted first', async () => {
      const page = await openWide(
        todaysOrders(
          { orderId: 'order-13', number: 13, state: 'accepted', acceptedAt: '11:55' },
          { orderId: 'order-14', number: 14 },
          { orderId: 'order-12', number: 12, state: 'paid', acceptedAt: '11:50' },
        ),
      );

      expect(page.orderNumbers(page.board())).toEqual(['12', '13']);
    });

    it('names on a ticket the customer who gave a name, and how many of each dish', async () => {
      const page = await openWide(todaysOrders({ number: 12, state: 'paid', customerName: 'Léa', lines: [{ name: 'Rougail saucisses', quantity: 2 }] }));

      expect(page.tickets()[0]).toHaveTextContent('Léa');
      expect(page.tickets()[0]).toHaveTextContent('2 × Rougail saucisses');
    });

    it('offers to hand a paid ticket over without its code, never one whose payment is still passing', async () => {
      const page = await openWide(todaysOrders({ orderId: 'order-12', number: 12, state: 'paid', acceptedAt: '11:50' }, { orderId: 'order-13', number: 13, state: 'accepted', acceptedAt: '11:55' }));

      expect(page.tickets().map((ticket) => page.queryHandOverWithoutCodeButton(ticket) !== null)).toEqual([true, false]);
    });

    it('takes off its board a ticket handed over without its code', async () => {
      const page = await openWide(todaysOrders({ number: 12, state: 'paid' }));

      page.handOverWithoutCode(page.tickets()[0]).confirmHandOver();

      expect(page.tickets()).toEqual([]);
    });

    it('says the stall is open while its board has no order', async () => {
      const page = await openWide(todaysOrders({ number: 14 }));

      expect(within(page.board()).getByRole('status')).toBeInTheDocument();
    });

    it('moves a ticket marked ready off its board, into a group of the orders ready', async () => {
      const page = await openWide(threeAccepted());

      page.markReady(page.tickets()[0]);

      expect(page.orderNumbers(page.board())).toEqual(['12', '13']);
      expect(page.orderNumbers(page.readyOrders())).toEqual(['11']);
    });

    it('puts an order ready back in its place among the tickets once that is taken back', async () => {
      const page = await openWide(threeAccepted());
      page.markReady(page.tickets()[1]);

      page.takeBack(within(page.readyOrders()).getByRole('article'));

      expect(page.orderNumbers(page.board())).toEqual(['11', '12', '13']);
      expect(page.queryReadyOrders()).toBeNull();
    });

    it('still has an order ready once the tablet is turned upright and back', async () => {
      const viewport = new FakeViewport().widen();
      const page = await LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'trading' })), paymentAccount: takingOrders(), orders: threeAccepted(), viewport });
      page.markReady(page.tickets()[0]);

      viewport.narrow();
      page.detectChanges();
      viewport.widen();
      page.detectChanges();

      expect(page.orderNumbers(page.board())).toEqual(['12', '13']);
    });

    it('lets a ticket whose payment is still passing be marked ready', async () => {
      const page = await openWide(threeAccepted());

      page.markReady(page.tickets()[1]);

      expect(page.orderNumbers(page.readyOrders())).toEqual(['12']);
    });

    it('totals what is left to prepare, dish by dish, each format apart', async () => {
      const page = await openWide(threeAccepted());

      expect(page.leftToPrepare()).toEqual(['3 × Bourguignon', '1 × Samoussas · 12 pièces', '1 × Samoussas · 6 pièces', '1 × Tarte tatin']);
    });

    it('leaves the dishes of an order ready out of what is left to prepare', async () => {
      const page = await openWide(threeAccepted());

      page.markReady(page.tickets()[0]);

      expect(page.leftToPrepare()).toEqual(['1 × Bourguignon', '1 × Samoussas · 12 pièces', '1 × Tarte tatin']);
    });

    it('says nothing of what is left to prepare once every order is ready', async () => {
      const page = await openWide(todaysOrders({ number: 12, state: 'paid' }));

      page.markReady(page.tickets()[0]);

      expect(page.queryLeftToPrepare()).toBeNull();
    });

    const twoRequests = (): FakeOrdersFacade => todaysOrders({ orderId: 'order-14', number: 14 }, { orderId: 'order-15', number: 15 });

    const onceItsButtonsAreLive = (page: LiveScreenPageObject): Promise<void> => waitFor(() => expect(page.queryAcceptButton(page.incomingRequest())).toBeEnabled());

    it('lists each request awaiting an answer with the minutes left to answer it', async () => {
      const page = await openWide(todaysOrders({ number: 14, answerBy: '11:52' }), at('11:45'));

      expect(page.requestRow(14)).toHaveTextContent(/\b7\b/);
    });

    it('shows the oldest request by itself, to refuse or accept, saying its place among those waiting', async () => {
      const page = await openWide(twoRequests());

      expect(page.orderNumbers(page.incomingRequest())).toEqual(['14']);
      expect(page.incomingRequest()).toHaveAccessibleName(/1\D+2/);
      expect(page.queryRanOutButton(page.incomingRequest())).toBeInTheDocument();
      expect(page.queryAcceptButton(page.incomingRequest())).toBeInTheDocument();
    });

    it('keeps the buttons of a request just shown disabled for a moment', async () => {
      const page = await openWide(twoRequests());

      expect(page.queryAcceptButton(page.incomingRequest())).toBeDisabled();
      expect(page.queryRanOutButton(page.incomingRequest())).toBeDisabled();
      await onceItsButtonsAreLive(page);
      expect(page.queryRanOutButton(page.incomingRequest())).toBeEnabled();
    });

    it('shows the next oldest request once one is answered, its buttons disabled for a moment again', async () => {
      const page = await openWide(twoRequests());
      await onceItsButtonsAreLive(page);

      page.accept(page.incomingRequest());

      expect(page.orderNumbers(page.incomingRequest())).toEqual(['15']);
      expect(page.queryAcceptButton(page.incomingRequest())).toBeDisabled();
    });

    it('puts a request just accepted among the tickets at once, before the accept is sent', async () => {
      const page = await openWide(todaysOrders({ number: 14 }));
      await onceItsButtonsAreLive(page);

      page.accept(page.incomingRequest());

      expect(page.tickets()).toHaveLength(1);
    });

    it('puts a request just accepted after the tickets accepted before it', async () => {
      const page = await openWide(todaysOrders({ orderId: 'order-12', number: 12, state: 'paid', acceptedAt: '11:50' }, { orderId: 'order-14', number: 14 }));
      await onceItsButtonsAreLive(page);

      page.accept(page.incomingRequest());

      expect(page.orderNumbers(page.board())).toEqual(['12', '14']);
    });

    it('offers on the ticket of an accept not yet sent only to take it back, which shows the request again', async () => {
      const page = await openWide(todaysOrders({ number: 14 }));
      await onceItsButtonsAreLive(page);
      page.accept(page.incomingRequest());

      expect(within(page.tickets()[0]).getAllByRole('button')).toEqual([page.queryTakeBackButton(page.tickets()[0])]);
      expect(page.queryTakeBackButton(page.newOrders())).toBeNull();
      page.takeBack(page.tickets()[0]);

      expect(page.tickets()).toEqual([]);
      expect(page.orderNumbers(page.incomingRequest())).toEqual(['14']);
    });

    it('counts the dishes of a request just accepted in what is left to prepare', async () => {
      const page = await openWide(todaysOrders({ number: 14 }));
      await onceItsButtonsAreLive(page);

      page.accept(page.incomingRequest());

      expect(page.leftToPrepare()).toEqual(['1 × Bourguignon']);
    });

    it('makes the lines of the request’s card boxes to tick, and marks the dish the vendor ticks sold out', async () => {
      const marketDays = arrived(day({ phase: 'trading' }));
      const page = await LiveScreenPageObject.render({
        marketDays,
        paymentAccount: takingOrders(),
        orders: todaysOrders({ number: 14, lines: BOURGUIGNON_AND_SIX_SAMOUSSAS }),
        now: at('00:00'),
        viewport: new FakeViewport().widen(),
      });
      await onceItsButtonsAreLive(page);

      page.sayADishRanOut(page.incomingRequest()).chooseRanOut(page.incomingRequest(), 'Bourguignon').markRanOut(page.incomingRequest());

      expect(marketDays.availabilityChanges).toEqual([{ marketId: 'market-1', date: '2026-08-15', itemId: 'item-2', soldOut: true }]);
    });

    it('shows a request again, saying so, when its answer could not be sent', async () => {
      const orders = todaysOrders({ number: 14 });
      const page = await openWide(orders);
      await onceItsButtonsAreLive(page);
      orders.goUnreachable();
      page.accept(page.incomingRequest());

      orders.sendUnsentAnswers();
      page.detectChanges();

      expect(within(page.incomingRequest()).getByRole('alert')).toBeInTheDocument();
    });

    it('closes a request left for later, which stays listed and no longer shows by itself', async () => {
      const page = await openWide(todaysOrders({ number: 14 }));

      page.answerLater();

      expect(page.queryIncomingRequest()).toBeNull();
      expect(page.requestRow(14)).toBeInTheDocument();
    });

    it('shows the next request once one is left for later', async () => {
      const page = await openWide(twoRequests());

      page.answerLater();

      expect(page.orderNumbers(page.incomingRequest())).toEqual(['15']);
    });

    it('shows a request left for later again from its row', async () => {
      const page = await openWide(todaysOrders({ number: 14 }));
      page.answerLater();

      page.showRequest(14);

      expect(page.orderNumbers(page.incomingRequest())).toEqual(['14']);
    });

    it('opens the keypad over a request showing, saying there how many requests wait', async () => {
      const page = await openWide(twoRequests());

      page.openKeypad();

      expect(page.queryIncomingRequest()).toBeNull();
      expect(page.queryKeypad()).toHaveAccessibleDescription(/\b2\b/);
    });

    it('shows the oldest request again once the keypad is closed', async () => {
      const page = await openWide(twoRequests());
      page.openKeypad();

      page.closeKeypad();

      expect(page.orderNumbers(page.incomingRequest())).toEqual(['14']);
    });

    it('shows a request arriving while the keypad is open only once it is closed', async () => {
      const orders = new FakeOrdersFacade();
      const page = await openWide(orders);
      page.openKeypad();

      orders.with('market-1', [listedOrder({ number: 14 })]);
      orders.load('market-1');
      page.detectChanges();

      expect(page.queryIncomingRequest()).toBeNull();
      expect(page.closeKeypad().orderNumbers(page.incomingRequest())).toEqual(['14']);
    });

    it('keeps on its board, as an alert, an accepted order whose payment fell through, until the vendor has seen it', async () => {
      const page = await openWide(todaysOrders({ number: 12, state: 'released', acceptedAt: '11:50' }));

      expect(page.queryAlert(page.tickets()[0])).toBeInTheDocument();
      expect(page.dismiss(page.tickets()[0]).tickets()).toEqual([]);
    });

    it('leaves the dishes of an order whose payment fell through out of what is left to prepare', async () => {
      const page = await openWide(todaysOrders({ number: 12, state: 'released', acceptedAt: '11:50' }));

      expect(page.queryLeftToPrepare()).toBeNull();
    });

    it('offers no way to hand over or mark ready an order whose payment fell through', async () => {
      const page = await openWide(todaysOrders({ number: 12, state: 'released', acceptedAt: '11:50' }));

      expect(within(page.tickets()[0]).getAllByRole('button')).toHaveLength(1);
    });

    it.each(['cancelled', 'expired'])('keeps among its requests, as an alert, a request %s before its answer, until the vendor has seen it', async (state) => {
      const page = await openWide(todaysOrders({ number: 14, state }));

      expect(page.queryIncomingRequest()).toBeNull();
      expect(page.queryAlert(page.newOrders())).toBeInTheDocument();
      expect(page.dismiss(page.newOrders()).queryAlert(page.newOrders())).toBeNull();
    });

    const openWideWithBourguignon = (orders = new FakeOrdersFacade()): Promise<LiveScreenPageObject> =>
      LiveScreenPageObject.render({
        marketDays: arrived(day({ phase: 'trading', itemIds: ['item-1'] })),
        catalogue: catalogueOf(item('item-1', 'Bourguignon')),
        paymentAccount: takingOrders(),
        orders,
        viewport: new FakeViewport().widen(),
      });

    it('keeps its dishes away until Plats opens them, with the way to the menu’s editor', async () => {
      const page = await openWideWithBourguignon();
      expect(page.queryDish('Bourguignon')).toBeNull();

      page.openDishes();

      expect(within(page.dishesDrawer()).getByRole('button', { name: 'Bourguignon' })).toBeInTheDocument();
      expect(within(page.dishesDrawer()).getByRole('link', { name: 'Modifier le menu' })).toBeInTheDocument();
    });

    it('counts on Plats the dishes sold out', async () => {
      const page = await openWideWithBourguignon();

      page.openDishes().markSoldOut('Bourguignon');

      expect(page.dishesButton()).toHaveTextContent(/1/);
    });

    it('closes its dishes on their Fermer', async () => {
      const page = await openWideWithBourguignon();

      page.openDishes().closeDishes();

      expect(page.queryDish('Bourguignon')).toBeNull();
    });

    it('shows a request arriving while its dishes are open only once they are closed', async () => {
      const page = await openWideWithBourguignon(todaysOrders({ number: 14 }));

      page.answerLater().openDishes().showRequest(14);

      expect(page.queryIncomingRequest()).toBeNull();
      expect(page.closeDishes().orderNumbers(page.incomingRequest())).toEqual(['14']);
    });

    const twoHandedOver = (...others: Partial<ListedOrderView>[]): FakeOrdersFacade =>
      todaysOrders({ orderId: 'order-11', number: 11, state: 'collected', collectedAt: '12:10' }, { orderId: 'order-12', number: 12, state: 'collected-without-code', collectedAt: '12:20' }, ...others);

    it('opens from Remises the orders handed over, the newest first, saying which went without a code', async () => {
      const page = await openWide(twoHandedOver());

      page.openHandedOver();

      expect(page.orderNumbers(page.handedOverDialog())).toEqual(['12', '11']);
      expect(within(page.handedOverDialog()).getAllByRole('article').map((order) => /sans code/.test(order.textContent ?? ''))).toEqual([true, false]);
    });

    it('shows a request arriving while the orders handed over are open only once they are closed', async () => {
      const page = await openWide(twoHandedOver({ orderId: 'order-14', number: 14 }));

      page.answerLater().openHandedOver().showRequest(14);

      expect(page.queryIncomingRequest()).toBeNull();
      expect(page.closeHandedOver().orderNumbers(page.incomingRequest())).toEqual(['14']);
    });

    it('keeps closing the stall behind a menu in its bar, away from its dishes', async () => {
      const page = await openWideWithBourguignon();
      expect(page.openDishes().queryCloseStandButton()).toBeNull();

      page.closeDishes().openOtherActions();

      expect(page.queryCloseStandButton()).toBeInTheDocument();
    });

    it('closes the menu in its bar at a touch outside it', async () => {
      const page = await openWide();
      page.openOtherActions();

      page.touchTheBoard();

      expect(page.queryCloseStandButton()).toBeNull();
    });

    it('keeps no board, but the way to reopen, once the stall is closed', async () => {
      const page = await LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'trading', closed: true })), paymentAccount: takingOrders(), viewport: new FakeViewport().widen() });

      expect(page.queryBoard()).toBeNull();
      expect(page.queryReopenStandButton()).toBeInTheDocument();
    });

    it('turns from its list to its board, and back, as the screen widens and narrows', async () => {
      const viewport = new FakeViewport();
      const page = await LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'trading' })), paymentAccount: takingOrders(), viewport });

      viewport.widen();
      expect(page.detectChanges().queryBoard()).toBeInTheDocument();
      viewport.narrow();
      expect(page.detectChanges().queryBoard()).toBeNull();
      expect(page.queryOrdersPanel()).toBeInTheDocument();
    });

    it('keeps today’s dishes, with no board, for a vendor who takes no orders', async () => {
      const page = await LiveScreenPageObject.render({ marketDays: arrived(day({ phase: 'trading' })), viewport: new FakeViewport().widen() });

      expect(page.queryBoard()).toBeNull();
    });
  });
});
