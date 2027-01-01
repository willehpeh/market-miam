import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import type { Query } from '@nestjs/cqrs';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindLiveMarketDay, LiveDish, LiveMarketDay } from '@market-miam/market-days';
import { FindVatRegimeOfVendor } from '@market-miam/vendors';
import { Instant, LocalDate } from '@market-miam/common';
import { Availability, Basket, BasketLineSnapshot, BasketRefusedError, MarketDayNotTodayError, OnlineOrdersPause, PauseForMinutes, PauseUntilResumed, VendorMarketDay } from '@market-miam/ordering';
import { MarketId, VendorId } from '@market-miam/shared-kernel';
import { UpstreamTradingDays } from './upstream-trading-days';

const DATE = '2026-11-21';

class StubQueryGateway implements QueryGateway {
  constructor(
    private readonly liveDay: LiveMarketDay | undefined,
    private readonly vatRegime: string | undefined,
  ) {}

  async execute<R>(query: Query<R>): Promise<R> {
    if (isDeepStrictEqual(query, new FindVatRegimeOfVendor('vendor-1'))) {
      return this.vatRegime as R;
    }
    const asked = isDeepStrictEqual(query, new FindLiveMarketDay('vendor-1', 'market-1', DATE));
    return (asked ? this.liveDay : undefined) as R;
  }
}

const lines: BasketLineSnapshot[] = [
  { dishId: 'dish-1', quantity: 2 },
  { dishId: 'dish-2', variantId: 'small-id', quantity: 1 },
];

const dishOne: LiveDish = { itemId: 'dish-1', name: 'Dish one', price: 1250, soldOut: false };
const dishTwo: LiveDish = { itemId: 'dish-2', name: 'Dish two', variants: [{ id: 'small-id', name: 'Small', price: 900, soldOut: false }], soldOut: false };

const trading: LiveMarketDay = {
  dishes: [dishOne, dishTwo],
  closed: false,
  phase: 'trading',
  usualVatRateSet: true,
  opensAt: `${DATE}T07:00:00.000Z`,
  endsAt: `${DATE}T13:00:00.000Z`,
};

const VENDOR_MARKET_DAY = new VendorMarketDay(new VendorId('vendor-1'), new MarketId('market-1'), new LocalDate(DATE));
const NOON = new Instant(`${DATE}T11:00:00.000Z`);

const tradingDayOf = (vatRegime: string | undefined, liveDay?: LiveMarketDay) =>
  new UpstreamTradingDays(new StubQueryGateway(liveDay, vatRegime)).on(VENDOR_MARKET_DAY);

const tradingDayFor = (liveDay?: LiveMarketDay) => tradingDayOf('assujetti', liveDay);

describe('Trading days, from Market Days’ live day and the vendor’s VAT regime', () => {
  it('takes an order on a trading day whose menu has its dishes', async () => {
    expect((await tradingDayFor(trading)).availabilityOf(new Basket(lines).lines())).toBe('available');
  });

  it('gives the vendor until the live day’s end to answer, when it comes within 10 minutes of the hold', async () => {
    const answerBy = (await tradingDayFor(trading)).answerBy(new Instant(`${DATE}T12:55:00.000Z`));

    expect(answerBy.value()).toBe(`${DATE}T13:00:00.000Z`);
  });

  it('prices a basket from the live day’s dishes, at one price or by variant ID, naming each variant as Market Days does', async () => {
    const quote = (await tradingDayFor(trading)).quote(
      new Basket([
        { dishId: 'dish-1', quantity: 2 },
        { dishId: 'dish-2', variantId: 'small-id', quantity: 1 },
      ]),
    );

    expect(quote.lines().map((line) => line.snapshot())).toEqual([
      { dishId: 'dish-1', name: 'Dish one', quantity: 2, unitPrice: 1250 },
      { dishId: 'dish-2', variantId: 'small-id', name: 'Dish two', variant: 'Small', quantity: 1, unitPrice: 900 },
    ]);
  });

  it('prices each line at the VAT rate the live day gives its dish', async () => {
    const dishes = [{ ...dishOne, vatBasisPoints: 550 }, { ...dishTwo, vatBasisPoints: 1000 }];

    const quote = (await tradingDayFor({ ...trading, dishes })).quote(new Basket(lines));

    expect(quote.lines().map((line) => line.snapshot())).toEqual([
      { dishId: 'dish-1', name: 'Dish one', quantity: 2, unitPrice: 1250, vatBasisPoints: 550 },
      { dishId: 'dish-2', variantId: 'small-id', name: 'Dish two', variant: 'Small', quantity: 1, unitPrice: 900, vatBasisPoints: 1000 },
    ]);
  });

  it('refuses a variant Market Days reports sold out, while another variant of the dish sells', async () => {
    const pizza: LiveDish = {
      itemId: 'dish-2',
      name: 'Dish two',
      variants: [{ id: 'small-id', name: 'Small', price: 900, soldOut: true }, { id: 'large-id', name: 'Large', price: 1200, soldOut: false }],
      soldOut: false,
    };
    const day = await tradingDayFor({ ...trading, dishes: [pizza] });

    expect(() => day.quote(new Basket([{ dishId: 'dish-2', variantId: 'small-id', quantity: 1 }]))).toThrow(new BasketRefusedError('sold-out'));
    expect(day.quote(new Basket([{ dishId: 'dish-2', variantId: 'large-id', quantity: 1 }])).lines().map(line => line.snapshot())).toEqual([
      { dishId: 'dish-2', variantId: 'large-id', name: 'Dish two', variant: 'Large', quantity: 1, unitPrice: 1200 },
    ]);
  });

  it.each<[Availability, string, Partial<LiveMarketDay>]>([
    ['not-yet-open', 'the day due to open', { phase: 'due' }],
    ['not-yet-open', 'the day still to come', { phase: 'future' }],
    ['ended', 'the day over', { phase: 'over' }],
    ['ended', 'the day past', { phase: 'past' }],
    ['closed', 'the day closed by hand', { closed: true }],
    ['sold-out', 'one of its dishes sold out', { dishes: [dishOne, { ...dishTwo, soldOut: true }] }],
    ['not-taking-orders', 'no usual VAT rate set', { usualVatRateSet: false }],
  ])('refuses the order as %s when Market Days reports %s', async (availability, _, report) => {
    expect((await tradingDayFor({ ...trading, ...report })).availabilityOf(new Basket(lines).lines())).toBe(availability);
  });

  it('refuses the order as not-taking-orders when the vendor has declared no VAT regime', async () => {
    expect((await tradingDayOf(undefined, trading)).availabilityOf(new Basket(lines).lines())).toBe('not-taking-orders');
  });

  it('refuses the order as closed when Market Days reports no live day', async () => {
    expect((await tradingDayFor()).availabilityOf(new Basket(lines).lines())).toBe('closed');
  });

  it.each<[string, LiveMarketDay['phase']]>([
    ['still to come', 'future'],
    ['past', 'past'],
  ])('refuses a pause as not today when Market Days reports the day %s', async (_, phase) => {
    const day = await tradingDayFor({ ...trading, phase });

    expect(() => day.pause(new OnlineOrdersPause(VENDOR_MARKET_DAY), NOON, new PauseUntilResumed())).toThrow(MarketDayNotTodayError);
  });

  it('takes a pause on today’s day due to open', async () => {
    const day = await tradingDayFor({ ...trading, phase: 'due' });

    const orders = new OnlineOrdersPause(VENDOR_MARKET_DAY);

    day.pause(orders, NOON, new PauseUntilResumed());

    expect(orders.isPausedAt(NOON)).toBe(true);
  });

  it('counts a timed pause on a day due to open from the instant Market Days says it opens', async () => {
    const day = await tradingDayFor({ ...trading, phase: 'due', opensAt: `${DATE}T07:00:00.000Z` });
    const orders = new OnlineOrdersPause(VENDOR_MARKET_DAY);

    day.pause(orders, new Instant(`${DATE}T06:00:00.000Z`), new PauseForMinutes(15));

    expect(orders.viewAt(new Instant(`${DATE}T06:00:00.000Z`))).toEqual({ kind: 'timed', since: `${DATE}T06:00:00.000Z`, until: `${DATE}T07:15:00.000Z` });
  });
});
