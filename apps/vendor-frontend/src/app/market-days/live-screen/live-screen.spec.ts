import { screen, waitFor, within } from '@testing-library/angular';
import { LiveScreenPageObject } from './live-screen.page-object';
import { FakeMarketDayFacade } from '../fake.market-day.facade';
import { testMarketDayView as day } from '../test-market-day-view.builder';
import { MarketDayView } from '../market-days';
import { catalogueOf } from '../../catalogue/fake.catalogue.facade';
import { CatalogueItemView } from '../../catalogue/catalogue';
import { catalogueItem } from '../../catalogue/catalogue-item.builder';
import { FakePaymentAccountFacade } from '../../payment-account/fake.payment-account.facade';
import { FakeOrdersFacade } from '../../orders/fake.orders.facade';
import { ListedOrderView } from '../../orders/listed-order';
import { listedOrder } from '../../orders/listed-order.builder';

const item = (itemId: string, name: string): CatalogueItemView => catalogueItem({ itemId, name });

// Market days whose one day has already arrived.
function showing(view: MarketDayView): FakeMarketDayFacade {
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
  facade.holding('market-1', orders.map(listedOrder));
  return facade;
}

function openOnATradingDay(orders: FakeOrdersFacade): Promise<LiveScreenPageObject> {
  return LiveScreenPageObject.render({ marketDays: showing(day({ phase: 'trading' })), paymentAccount: takingOrders(), orders });
}

describe('LiveScreen', () => {
  it('waits while the day is still arriving', async () => {
    const page = await LiveScreenPageObject.render();

    expect(page.loadingStatus()).toBeTruthy();
  });

  it('waits while the catalogue is still arriving', async () => {
    const marketDays = showing(day({ phase: 'due' }));
    const catalogue = catalogueOf();
    catalogue.loading.set(true);
    const page = await LiveScreenPageObject.render({ marketDays, catalogue });

    expect(page.loadingStatus()).toBeTruthy();
  });

  it('asks for the catalogue its rows are named from', async () => {
    const marketDays = showing(day({ phase: 'due' }));
    const catalogue = catalogueOf();
    await LiveScreenPageObject.render({ marketDays, catalogue });

    expect(catalogue.loaded).toBe(true);
  });

  it('opens on its orders for a vendor who takes orders', async () => {
    const page = await LiveScreenPageObject.render({ marketDays: showing(day({ phase: 'trading' })), paymentAccount: takingOrders() });

    expect(page.ordersTab().getAttribute('aria-selected')).toBe('true');
  });

  it('shows no tabs to a vendor who takes no orders', async () => {
    await LiveScreenPageObject.render({ marketDays: showing(day({ phase: 'trading' })) });

    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it.each([
    ['closed by hand', day({ phase: 'trading', closed: true })],
    ['past its end time', day({ phase: 'over' })],
  ])('shows no tabs once the day has ended, %s', async (_, ended) => {
    await LiveScreenPageObject.render({ marketDays: showing(ended), paymentAccount: takingOrders() });

    expect(screen.queryByRole('tablist')).toBeNull();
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

  it('says when each order was received', async () => {
    const page = await openOnATradingDay(todaysOrders({ receivedAt: '11:42' }));

    expect(within(page.orders()[0]).getByText(/11h42/)).toBeTruthy();
  });

  it('names the customer who gave a name with their order', async () => {
    const page = await openOnATradingDay(todaysOrders({ customerName: 'Marie' }));

    expect(within(page.orders()[0]).queryByText(/Marie/)).toBeTruthy();
  });

  it('says how many of each dish an order asks for', async () => {
    const page = await openOnATradingDay(todaysOrders({ lines: [{ name: 'Curry de légumes', quantity: 2 }] }));

    expect(within(page.orders()[0]).getByText(/2 × Curry de légumes/)).toBeTruthy();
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

  it('offers to refuse or accept an order awaiting an answer, under Nouvelles', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14 }));
    const order = within(page.newOrders()).getByRole('article');

    expect(page.queryRefuseButton(order)).toBeInTheDocument();
    expect(page.queryAcceptButton(order)).toBeInTheDocument();
  });

  it('holds an accept a few seconds, offering Annuler in place of the answers', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14 }));
    const order = within(page.newOrders()).getByRole('article');

    page.accept(order);

    expect(page.queryTakeBackButton(order)).toBeInTheDocument();
    expect(page.queryAcceptButton(order)).toBeNull();
    expect(page.queryRefuseButton(order)).toBeNull();
  });

  it('holds a refuse a few seconds, offering Annuler in place of the answers', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14 }));
    const order = within(page.newOrders()).getByRole('article');

    page.refuse(order);

    expect(page.queryTakeBackButton(order)).toBeInTheDocument();
    expect(page.queryAcceptButton(order)).toBeNull();
    expect(page.queryRefuseButton(order)).toBeNull();
  });

  it('gives the answers back once a held answer is taken back', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14 }));
    const order = within(page.newOrders()).getByRole('article');

    page.accept(order).takeBack(order);

    expect(page.queryAcceptButton(order)).toBeInTheDocument();
    expect(page.queryRefuseButton(order)).toBeInTheDocument();
    expect(page.queryTakeBackButton(order)).toBeNull();
  });

  it.each(['cancelled', 'expired'])('keeps an order %s under Nouvelles, with no answer to give, until the vendor says they understood', async (state) => {
    const page = await openOnATradingDay(todaysOrders({ number: 14, state }));

    expect(page.queryNewOrders()).toBeInTheDocument();
    const order = within(page.newOrders()).getByRole('article');
    expect(page.queryDismissButton(order)).toBeInTheDocument();
    expect(page.queryAcceptButton(order)).toBeNull();
    expect(page.queryRefuseButton(order)).toBeNull();
  });

  it('gives the answers back, saying so on the card, when a held answer could not be sent', async () => {
    const orders = todaysOrders({ number: 14 });
    const page = await openOnATradingDay(orders);
    page.accept(within(page.newOrders()).getByRole('article'));

    orders.goUnreachable();
    orders.sendHeldAnswers();
    page.detectChanges();

    expect(page.queryNewOrders()).toBeInTheDocument();
    const order = within(page.newOrders()).getByRole('article');
    expect(page.queryAlert(order)).toBeInTheDocument();
    expect(page.queryAcceptButton(order)).toBeInTheDocument();
    expect(page.queryRefuseButton(order)).toBeInTheDocument();
  });

  it('says no more that an answer could not be sent once the vendor answers again', async () => {
    const orders = todaysOrders({ number: 14 });
    const page = await openOnATradingDay(orders);
    page.accept(within(page.newOrders()).getByRole('article'));
    orders.goUnreachable();
    orders.sendHeldAnswers();
    page.detectChanges();
    const order = within(page.newOrders()).getByRole('article');

    page.accept(order).takeBack(order);

    expect(page.queryAlert(order)).toBeNull();
  });

  it('takes an order cancelled away once the vendor says they understood', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14, state: 'cancelled' }));

    page.dismiss(within(page.newOrders()).getByRole('article'));

    expect(page.orders()).toEqual([]);
  });

  it.each(['accepted', 'paid'])('puts an order %s under À remettre, with no answer to give', async (state) => {
    const page = await openOnATradingDay(todaysOrders({ number: 13, state }));

    expect(page.queryNewOrders()).toBeNull();
    expect(within(page.ordersToHandOver()).queryAllByRole('button')).toEqual([]);
  });

  it.each([
    'not-collected',
    'collected',
    'collected-without-code',
    'refused',
    'withdrawn',
    'released',
    'captured-by-hand',
    'refused-by-closing',
    'forfeited',
    'refunded',
    'disputed',
  ])('shows no order %s', async (state) => {
    const page = await openOnATradingDay(todaysOrders({ state }));

    expect(page.orders()).toEqual([]);
  });

  it('counts only the orders awaiting an answer under Nouvelles', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14 }, { number: 13, state: 'accepted' }));

    expect(within(page.newOrders()).getByRole('heading', { level: 2 })).toHaveTextContent(/1/);
  });

  it('says no order has arrived yet, in place of the group of new orders', async () => {
    const page = await openOnATradingDay(todaysOrders());

    expect(page.queryNewOrders()).toBeNull();
    expect(within(page.ordersPanel()).getByRole('status')).toBeTruthy();
  });

  it('counts the new orders on the Commandes tab', async () => {
    const page = await openOnATradingDay(todaysOrders({ number: 14 }, { number: 15 }));

    expect(page.ordersTab()).toHaveTextContent(/2/);
  });

  it('counts nothing on the Commandes tab while no order is new', async () => {
    const page = await openOnATradingDay(todaysOrders());

    expect(page.ordersTab()).not.toHaveTextContent(/\d/);
  });

  it('re-reads today’s orders as soon as the phone comes back to the screen', async () => {
    const orders = todaysOrders();
    const page = await openOnATradingDay(orders);
    orders.holding('market-1', [listedOrder()]);

    page.leaveTab().comeBackToTab();

    expect(page.orders()).toHaveLength(1);
  });

  it('opens Commandes again when the phone comes back to the screen', async () => {
    const page = await openOnATradingDay(todaysOrders());
    page.openDishesTab();

    page.leaveTab().comeBackToTab();

    expect(page.ordersTab().getAttribute('aria-selected')).toBe('true');
  });

  it('says so when today’s orders cannot be read', async () => {
    const orders = new FakeOrdersFacade();
    orders.goUnreachable();
    await openOnATradingDay(orders);

    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('keeps today’s dishes under Plats for a vendor who takes orders', async () => {
    const page = await LiveScreenPageObject.render({
      marketDays: showing(day({ phase: 'trading', itemIds: ['item-1'] })),
      catalogue: catalogueOf(item('item-1', 'Bourguignon')),
      paymentAccount: takingOrders(),
    });
    expect(screen.queryByRole('button', { name: 'Bourguignon' })).toBeNull();

    page.openDishesTab();

    expect(page.dish('Bourguignon')).toBeTruthy();
  });

  it('names the day it is standing in', async () => {
    await LiveScreenPageObject.render({ marketDays: showing(day({ phase: 'due' })) });

    expect(screen.getByRole('heading', { name: /samedi 15 août/i })).toBeTruthy();
    expect(screen.getByText(/Marché de la Croix-Rousse/)).toBeTruthy();
  });

  // Unlike the editor, which offers the whole catalogue to tick, the live screen shows
  // only what the vendor brought — the rows are the day's menu, in catalogue order.
  it("lists the day's menu, not the whole catalogue", async () => {
    await LiveScreenPageObject.render({
      marketDays: showing(day({ phase: 'due', itemIds: ['item-3', 'item-1'] })),
      catalogue: catalogueOf(item('item-1', 'Bourguignon'), item('item-2', 'Rôti'), item('item-3', 'Tatin')),
    });

    expect(screen.getByText('Bourguignon')).toBeTruthy();
    expect(screen.getByText('Tatin')).toBeTruthy();
    expect(screen.queryByText('Rôti')).toBeNull();
  });

  // Decision 41's guard state: the commands this screen fires are refused for any day
  // but today, so the screen refuses the same thing — a reactive branch, not a route guard.
  it('says so when the day is not today', async () => {
    await LiveScreenPageObject.render({ marketDays: showing(day({ phase: 'future', itemIds: ['item-1'] })) });

    expect(screen.getByText(/ce marché n.a pas lieu aujourd.hui/i)).toBeTruthy();
    expect(screen.queryByText('Bourguignon')).toBeNull();
  });

  // A stale bookmark or a hand-typed URL — the editor's "n'est plus programmé" precedent.
  // The API answers 404 and the slot says missing, which lands in the same branch.
  it('says so when the day is unknown', async () => {
    const marketDays = new FakeMarketDayFacade();
    marketDays.day.set({ status: 'missing' });
    await LiveScreenPageObject.render({ marketDays });

    expect(screen.getByText(/ce marché n.a pas lieu aujourd.hui/i)).toBeTruthy();
  });

  // Decision 58: one day by id, never the 56-day window. The list drops a day at endTime,
  // which is mid-afternoon on the very screen the vendor ran the market on.
  it('says the market could not be loaded when the day failed to arrive', async () => {
    const marketDays = new FakeMarketDayFacade();
    marketDays.day.set({ status: 'failed' });
    await LiveScreenPageObject.render({ marketDays });

    expect(screen.getByText("Le marché n'a pas pu être chargé.")).toBeInTheDocument();
    expect(screen.queryByText(/pas lieu aujourd'hui/i)).toBeNull();
  });

  it('says the market could not be loaded when the catalogue failed to arrive', async () => {
    const marketDays = showing(day({ phase: 'trading', itemIds: ['item-1'] }));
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

  // Today, with Bourguignon and Tatin on the menu: both fakes, ready for render.
  const aLiveDay = (soldOutItemIds: string[] = [], overrides: Partial<MarketDayView> = {}) => ({
    marketDays: showing(day({ phase: 'due', itemIds: ['item-1', 'item-2'], soldOutItemIds, ...overrides })),
    catalogue: catalogueOf(item('item-1', 'Bourguignon'), item('item-2', 'Tatin')),
  });

  // Decision 7: marking is one fast tap on a full-width row, and the row moving into the
  // épuisé group is the receipt — no toast, no confirm.
  it('marks a dish sold out with one tap, the row moving as the receipt', async () => {
    const { marketDays, catalogue } = aLiveDay();
    const page = await LiveScreenPageObject.render({ marketDays, catalogue });

    page.markSoldOut('Bourguignon');

    expect(marketDays.availabilityChanges).toEqual([
      { marketId: 'market-1', date: '2026-08-15', itemId: 'item-1', soldOut: true },
    ]);
    expect(page.soldOutDish('Bourguignon')).toBeTruthy();
  });

  // Decision 7's undo: restore is a tap inside the épuisé group, not a toggle next to
  // the action it undoes.
  it('restores a dish with a tap inside the épuisé group', async () => {
    const { marketDays, catalogue } = aLiveDay(['item-2']);
    const page = await LiveScreenPageObject.render({ marketDays, catalogue });

    page.restore('Tatin');

    expect(marketDays.availabilityChanges).toEqual([
      { marketId: 'market-1', date: '2026-08-15', itemId: 'item-2', soldOut: false },
    ]);
    expect(page.querySoldOutGroup()).toBeNull();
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

  // Decision 20: the page mutates under a screen reader with no visible cue it can read —
  // the move is announced, politely.
  it('announces the move', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay());

    page.markSoldOut('Bourguignon');
    expect(screen.getByText('Bourguignon épuisé')).toBeTruthy();

    page.restore('Bourguignon');
    expect(screen.getByText('Bourguignon disponible')).toBeTruthy();
  });

  // Decision 37: the broadcast receipt — the one change on this screen the vendor did not
  // cause — ends the header's line, where the day's phase is read; which phase, the market
  // day says (2026-12-06).
  it('says the day’s phase in its header', async () => {
    const page = await LiveScreenPageObject.render({
      marketDays: showing(day({ phase: 'trading', itemIds: ['item-1', 'item-2'] })),
      catalogue: catalogueOf(item('item-1', 'Bourguignon'), item('item-2', 'Tatin')),
    });

    expect(page.header()).toHaveTextContent(/en direct/i);
  });

  // Decision 20: the tapped row's element is destroyed when it changes group, which
  // strands keyboard and switch-control focus — so focus follows the row.
  it('moves focus with the row it moved', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay());

    page.markSoldOut('Bourguignon');

    await waitFor(() => expect(page.soldOutDish('Bourguignon')).toHaveFocus());
  });

  // Decision 38: no confirm dialog — the placement is the mistap protection, at the foot
  // of the page, furthest from the rows tapped all morning.
  it('closes the stand with a tap at the foot', async () => {
    const { marketDays, catalogue } = aLiveDay([], { phase: 'trading' });
    const page = await LiveScreenPageObject.render({ marketDays, catalogue });

    page.closeStand();

    expect(marketDays.closures).toEqual([{ marketId: 'market-1', date: '2026-08-15', closed: true }]);
  });

  // Decision 38: the closed screen is a full state, not a disabled one — the banner slot
  // says what the customer now sees, and Rouvrir sits exactly where Fermer stood.
  it('says the stand is closed and offers to reopen it', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'trading', closed: true }));

    expect(screen.getByText('Stand fermé')).toBeTruthy();
    expect(screen.getByText('Vos clients ne voient plus ce marché.')).toBeTruthy();
    expect(page.reopenStandButton()).toBeTruthy();
    expect(page.queryCloseStandButton()).toBeNull();
  });

  // Close is more reversible than sold-out (decision 38), so the door back is one tap in
  // the place the door out was — no confirm either.
  it('reopens the stand with a tap on Rouvrir', async () => {
    const { marketDays, catalogue } = aLiveDay([], { phase: 'trading', closed: true });
    const page = await LiveScreenPageObject.render({ marketDays, catalogue });

    page.reopenStand();

    expect(marketDays.closures).toEqual([{ marketId: 'market-1', date: '2026-08-15', closed: false }]);
  });

  // Decision 10: the editor must stay reachable during the market — *j'ai apporté une
  // plaque de plus* is real, and setMenu only ever guarded past days.
  it('keeps the editor reachable with a discreet link', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'trading' }));

    expect(page.editMenuLink().getAttribute('href')).toBe('/dashboard/market/market-1/2026-08-15/menu');
  });

  // Decision 38: the closed screen is a full state, not a disabled one. Decision 29 makes
  // the domain refuse setMenu once the stand is shut, so a link still offering it would
  // buy the vendor a 400 on the first mistap.
  it('takes the editor link away once the stand is closed', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'trading', closed: true }));

    expect(page.queryEditMenuLink()).toBeNull();
  });

  // Decision 63: the screen stops offering the editor once the market is over, while the
  // domain keeps accepting the edit — the same split decision 60 makes for the rows one
  // line above. A menu edited at 15h rewrites the set 2b is about to ask the vendor to
  // judge, and nothing on this screen should invite that.
  it('takes the editor link away once the market is over', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'over' }));

    expect(page.queryEditMenuLink()).toBeNull();
  });

  // Decision 48: inert means the rows stop being availability controls, not that they stop
  // being rows — they keep their markup and both groups keep their split, which is what
  // decision 70 left standing when the bilan took its own route. Asserted as disabled rather than by clicking: fireEvent
  // dispatches straight to the listener, where a browser suppresses activation entirely.
  it('stops the rows being availability controls once the stand is closed', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay(['item-2'], { phase: 'trading', closed: true }));

    expect(page.dish('Bourguignon')).toBeDisabled();
    expect(page.soldOutDish('Tatin')).toBeDisabled();
  });

  // A backgrounded phone fires no timer, which is what this is for: the vendor puts the
  // phone in their apron at 11h and takes it out at 13h30.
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

  // Decision 60: `over` is a full state, not the else-branch of the foot. Before the point
  // lookup an ended day could not reach this screen at all; now it stays open on it all
  // afternoon, and the foot would otherwise offer *je ne peux pas venir* at 13h05 to a
  // vendor who traded all morning.
  it('offers neither close nor call-off once the clock has ended the day', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'over' }));

    expect(page.queryCloseStandButton()).toBeNull();
    expect(page.queryCallOffButton()).toBeNull();
  });

  // Decision 48's treatment, for the same reason one phase later: *épuisé* is a claim
  // about a stall that is no longer there, and decision 49 reads these marks back as a
  // rating. The rows stay rows; the bilan is a link at the foot, not a mode on them.
  it('stops the rows being availability controls once the market is over', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay(['item-2'], { phase: 'over' }));

    expect(page.dish('Bourguignon')).toBeDisabled();
    expect(page.soldOutDish('Tatin')).toBeDisabled();
  });

  // Decision 70: the bilan took its own route, so the foot decision 60 left empty carries
  // the door to it rather than the rating itself.
  it('offers the bilan once the market is over', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'over' }));

    expect(page.bilanLink().getAttribute('href')).toBe('/dashboard/market/market-1/2026-08-15/bilan');
  });

  // A closed day is finished whatever the clock says (decision 69), so the vendor who
  // packed up at 11h can judge the morning without waiting for endTime.
  it('offers the bilan on a stand the vendor closed early', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'trading', closed: true }));

    expect(page.bilanLink()).toBeTruthy();
    expect(page.reopenStandButton()).toBeTruthy();
  });

  // Decision 75: *je ne peux pas venir* before the market opened calls the day off — the
  // rows stay dead, because a closed stand takes no marks, but there is no morning to look
  // back on and the domain would refuse the bilan.
  it('offers no bilan on a stand called off before the market opened', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'due', closed: true, calledOff: true }));

    expect(page.queryBilanLink()).toBeNull();
    expect(page.dish('Bourguignon')).toBeDisabled();
    expect(page.reopenStandButton()).toBeTruthy();
  });

  // The domain refuses a bilan for a day still being traded, and the screen declines the
  // same thing rather than offering a door onto a refusal.
  it('offers no bilan while the stand is still open', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'trading' }));

    expect(page.queryBilanLink()).toBeNull();
  });

  // A live defect the moment `over` can reach the screen: decision 50 makes reopen raise
  // MarketDayEndedError past endTime, and the failure path is a silent snap-back — a
  // button that does nothing.
  it('offers no reopen once the clock has ended the day', async () => {
    const page = await LiveScreenPageObject.render(aLiveDay([], { phase: 'over', closed: true }));

    expect(page.queryReopenStandButton()).toBeNull();
  });

  // Decision 52: the verb flips at startTime because a door is an offer, not a record —
  // *je ne peux pas venir* is what the vendor means at 7h, *fermer le stand* at 9h.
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

  // The door is gated on today, not on a menu: decision 16's guard is *today*, and an empty
  // menu makes the sentence no less true. The banner is the half that needs a menu.
  it('offers the call-off with no menu at all', async () => {
    const page = await LiveScreenPageObject.render({ marketDays: showing(day({ phase: 'due' })) });

    expect(page.callOffButton()).toBeTruthy();
  });
});
