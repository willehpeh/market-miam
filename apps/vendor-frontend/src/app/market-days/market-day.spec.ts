import { onTestFinished, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { waitFor } from '@testing-library/angular';
import { provideRouter, Router } from '@angular/router';
import { provideState, provideStore } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MarketDays, MarketDayView } from './market-days';
import { MarketDay } from './market-day';
import { UnratedMarketDay } from './unrated-market-day';
import { HttpMarketDays } from './http.market-days';
import { marketDayFeature } from './store/market-day.state';
import { MarketDayEffects } from './store/market-day.effects';
import { MarketDayFacade } from './market-day.facade';
import { StoreMarketDayFacade } from './store.market-day.facade';
import { MarketSchedules, MarketScheduleView, NewSchedule } from '../markets/market-schedules';
import { HttpMarketSchedules } from '../markets/http.market-schedules';
import { marketScheduleFeature } from '../markets/market-schedule.state';
import { MarketScheduleEffects } from '../markets/market-schedule.effects';
import { MarketScheduleFacade } from '../markets/market-schedule.facade';
import { StoreMarketScheduleFacade } from '../markets/store.market-schedule.facade';
import { provideNotifications } from '../core/notifications/notifications.providers';
import { NotificationsFacade } from '../core/notifications/notifications.facade';

const day: Omit<MarketDayView, 'itemIds'> = {
  scheduleId: 'schedule-1',
  marketId: 'market-1',
  date: '2026-08-15',
  day: 'SAT',
  startTime: '08:00',
  endTime: '13:00',
  absent: false,
  phase: 'future',
  closed: false,
  calledOff: false,
  soldOutItemIds: [],
  soldOutVariantIds: {},
  outcomes: {},
  market: { name: 'Marché de la Croix-Rousse', town: 'Lyon', codePostal: '69004' },
};

const availability = (itemId: string) => `/api/market-days/market-1/2026-08-15/items/${itemId}/availability`;
const closure = '/api/market-days/market-1/2026-08-15/closed';
const bilan = '/api/market-days/market-1/2026-08-15/bilan';

const asSent = (items: Record<string, unknown>[]) => ({ marketDays: [{ ...day, items }] });

describe('MarketDays', () => {
  let facade: MarketDayFacade;
  let schedules: MarketScheduleFacade;
  let httpCtrl: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: MarketDays, useClass: HttpMarketDays },
        provideStore(),
        provideState(marketDayFeature),
        provideEffects(MarketDayEffects),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'dashboard', children: [] },
          { path: 'dashboard/markets', children: [] },
          { path: 'dashboard/market/:marketId/:date/live', children: [] },
        ]),
        { provide: MarketDayFacade, useClass: StoreMarketDayFacade },
        { provide: MarketSchedules, useClass: HttpMarketSchedules },
        provideState(marketScheduleFeature),
        provideEffects(MarketScheduleEffects),
        { provide: MarketScheduleFacade, useClass: StoreMarketScheduleFacade },
        provideNotifications(),
      ],
    });
    facade = TestBed.inject(MarketDayFacade);
    schedules = TestBed.inject(MarketScheduleFacade);
    httpCtrl = TestBed.inject(HttpTestingController);
    onTestFinished(() => httpCtrl.verify());
  });

  it('requests the upcoming days when asked to load', () => {
    facade.load();

    const req = httpCtrl.expectOne('/api/market-days/upcoming');
    expect(req.request.method).toBe('GET');
  });

  // The API joins each day's menu to the catalogue. Nothing here renders that join: the
  // card counts ids, the editor ticks them, and both take names and prices from the
  // catalogue store.
  it('shows the days as loading until they arrive', () => {
    facade.load();

    expect(facade.loading()).toBe(true);
    httpCtrl.expectOne('/api/market-days/upcoming').flush(asSent([]));
    expect(facade.loading()).toBe(false);
  });

  it('keeps the item ids and drops the detail joined onto them', () => {
    facade.load();

    httpCtrl.expectOne('/api/market-days/upcoming').flush(
      asSent([{ itemId: 'item-1', name: 'Bourguignon', description: '', price: 1300, imageReference: 'v1/x' }]),
    );

    expect(facade.days()).toEqual([new MarketDay({ ...day, itemIds: ['item-1'] })]);
    expect(facade.loading()).toBe(false);
  });

  describe('as the day goes on', () => {
    const upcoming = '/api/market-days/upcoming';
    const answer = (...days: Partial<MarketDayView>[]) =>
      httpCtrl.expectOne(upcoming).flush({ marketDays: days.map((overrides) => ({ ...day, ...overrides, items: [] })) });

    beforeEach(() => {
      vi.useFakeTimers();
      onTestFinished(() => {
        vi.useRealTimers();
        httpCtrl.match('/api/market-days/unrated');
      });
    });

    it('asks for the days again once the first of today’s markets to start or end does', () => {
      facade.load();
      answer({ phase: 'trading', nextPhaseInMs: 120_000 }, { marketId: 'market-2', phase: 'due', nextPhaseInMs: 60_000 });

      vi.advanceTimersByTime(60_000);

      expect(httpCtrl.match(upcoming)).toHaveLength(1);
    });

    it('asks for the days again an hour on while none of them starts or ends today, so a dashboard left awake overnight finds tomorrow’s market', () => {
      facade.load();
      answer({ phase: 'future' });

      vi.advanceTimersByTime(59 * 60_000);
      const askedWithinTheHour = httpCtrl.match(upcoming).length;
      vi.advanceTimersByTime(60_000);

      expect(askedWithinTheHour).toBe(0);
      expect(httpCtrl.match(upcoming)).toHaveLength(1);
    });

    it('keeps the days on screen while it asks for them again', () => {
      facade.load();
      answer({ phase: 'due', nextPhaseInMs: 60_000 });

      vi.advanceTimersByTime(60_000);

      expect(facade.loading()).toBe(false);
      answer({ phase: 'trading' });
      expect(facade.days().map((shown) => shown.isTrading())).toEqual([true]);
    });

    it('keeps the days on screen when asking for them again fails', () => {
      facade.load();
      answer({ phase: 'due', nextPhaseInMs: 60_000 });

      vi.advanceTimersByTime(60_000);
      httpCtrl.expectOne(upcoming).flush(null, { status: 500, statusText: 'Server Error' });

      expect(facade.failed()).toBe(false);
      expect(facade.days()).toHaveLength(1);
    });

    it('asks for the days again a little later when asking for them again failed', () => {
      facade.load();
      answer({ phase: 'due', nextPhaseInMs: 60_000 });
      vi.advanceTimersByTime(60_000);
      httpCtrl.expectOne(upcoming).flush(null, { status: 500, statusText: 'Server Error' });

      vi.advanceTimersByTime(15_000);

      expect(httpCtrl.match(upcoming)).toHaveLength(1);
    });

    it('keeps asking for the days while asking for them again fails', () => {
      facade.load();
      answer({ phase: 'due', nextPhaseInMs: 60_000 });
      vi.advanceTimersByTime(60_000);
      httpCtrl.expectOne(upcoming).flush(null, { status: 500, statusText: 'Server Error' });
      vi.advanceTimersByTime(15_000);
      httpCtrl.expectOne(upcoming).flush(null, { status: 500, statusText: 'Server Error' });

      vi.advanceTimersByTime(15_000);

      answer({ phase: 'trading' });
      expect(facade.days().map((shown) => shown.isTrading())).toEqual([true]);
    });

    it('asks for nothing again when the first read of the days fails, leaving that to the screen’s retry', () => {
      facade.load();
      httpCtrl.expectOne(upcoming).flush(null, { status: 500, statusText: 'Server Error' });

      vi.advanceTimersByTime(60_000);

      expect(httpCtrl.match(upcoming)).toHaveLength(0);
    });

    it('asks which days await their bilan as a market ends, with nothing shown as loading', () => {
      facade.load();
      answer({ phase: 'trading', nextPhaseInMs: 60_000 });

      vi.advanceTimersByTime(60_000);

      answer();
      expect(facade.unratedLoading()).toBe(false);
      const [asked] = httpCtrl.match('/api/market-days/unrated');
      asked?.flush({ marketDays: [{ marketId: 'market-1', date: '2026-08-15', day: 'SAT', marketName: 'Marché de la Croix-Rousse' }] });
      expect(facade.unrated().map((unrated) => unrated.marketId())).toEqual(['market-1']);
    });

    it('asks for the days again when the vendor comes back to the app', () => {
      facade.load();
      answer({ phase: 'trading' });

      document.dispatchEvent(new Event('visibilitychange'));

      expect(httpCtrl.match(upcoming)).toHaveLength(1);
    });

    it('asks for nothing on coming back while no screen has asked for the days', () => {
      document.dispatchEvent(new Event('visibilitychange'));

      expect(httpCtrl.match(upcoming)).toHaveLength(0);
    });

    it('asks for nothing when the vendor leaves the app', () => {
      facade.load();
      answer({ phase: 'trading' });
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      onTestFinished(() => { Reflect.deleteProperty(document, 'visibilityState'); });

      document.dispatchEvent(new Event('visibilitychange'));

      expect(httpCtrl.match(upcoming)).toHaveLength(0);
    });
  });

  // Decision 58: the live screen reads one day by id rather than finding it in the list.
  // At endTime today's day leaves the upcoming window, and the screen the vendor ran the
  // market on would fall to its guard branch mid-afternoon.
  describe('the one day the live screen stands on', () => {
    const point = '/api/market-days/market-1/2026-08-15';

    // What the live screen's header says of the day (2026-12-06): an empty menu claims
    // nothing (decision 12), and a shut stand says so in its own box instead.
    it.each([
      ['opens at its start time while waiting', { phase: 'due', items: [{ itemId: 'item-1' }] }, { kind: 'opensAt', time: '8h' }],
      ['is live while trading', { phase: 'trading', items: [{ itemId: 'item-1' }] }, { kind: 'live' }],
      ['has ended past its end time', { phase: 'over', items: [{ itemId: 'item-1' }] }, { kind: 'ended' }],
      ['claims nothing with an empty menu', { phase: 'trading', items: [] }, { kind: 'none' }],
      ['claims nothing once the stand is shut', { phase: 'trading', closed: true, items: [{ itemId: 'item-1' }] }, { kind: 'none' }],
    ])('%s', (_, sent, phase) => {
      facade.loadDay('market-1', '2026-08-15');
      httpCtrl.expectOne(point).flush({ ...day, ...sent });

      const slot = facade.day();
      expect(slot.status === 'found' && slot.day.phase()).toEqual(phase);
    });

    it('asks for it by market and date', () => {
      facade.loadDay('market-1', '2026-08-15');

      expect(httpCtrl.expectOne(point).request.method).toBe('GET');
    });

    it('asks again once the phase it is in has run out', () => {
      vi.useFakeTimers();
      onTestFinished(() => { vi.useRealTimers(); });
      facade.loadDay('market-1', '2026-08-15');
      httpCtrl.expectOne(point).flush({ ...day, phase: 'due', nextPhaseInMs: 60_000, items: [] });

      vi.advanceTimersByTime(60_000);

      httpCtrl.expectOne(point).flush({ ...day, phase: 'trading', items: [] });
    });

    it('waits for the whole phase, counted from the answer, so a tap in the meantime does not restart it', () => {
      vi.useFakeTimers();
      onTestFinished(() => { vi.useRealTimers(); });
      facade.loadDay('market-1', '2026-08-15');
      httpCtrl.expectOne(point).flush({ ...day, phase: 'trading', nextPhaseInMs: 60_000, items: [{ itemId: 'item-1' }] });

      vi.advanceTimersByTime(30_000);
      httpCtrl.expectNone(point);
      facade.markSoldOut('market-1', '2026-08-15', 'item-1');
      httpCtrl.expectOne(availability('item-1')).flush(null);
      vi.advanceTimersByTime(30_000);

      httpCtrl.expectOne(point).flush({ ...day, phase: 'over', items: [{ itemId: 'item-1' }] });
    });

    it('counts from the latest answer, not one an earlier ask set', () => {
      vi.useFakeTimers();
      onTestFinished(() => { vi.useRealTimers(); });
      facade.loadDay('market-1', '2026-08-15');
      httpCtrl.expectOne(point).flush({ ...day, phase: 'due', nextPhaseInMs: 60_000, items: [] });
      facade.loadDay('market-1', '2026-08-15');
      httpCtrl.expectOne(point).flush({ ...day, phase: 'due', nextPhaseInMs: 30_000, items: [] });

      vi.advanceTimersByTime(30_000);

      httpCtrl.expectOne(point).flush({ ...day, phase: 'trading', items: [] });
    });

    it('sets no timer on a day that carries no countdown', () => {
      vi.useFakeTimers();
      onTestFinished(() => { vi.useRealTimers(); });
      facade.loadDay('market-1', '2026-08-15');
      httpCtrl.expectOne(point).flush({ ...day, phase: 'over', items: [] });

      vi.advanceTimersByTime(24 * 60 * 60_000);

      httpCtrl.expectNone(point);
    });

    it('is still loading until the answer arrives, so no guard state flashes', () => {
      facade.loadDay('market-1', '2026-08-15');

      expect(facade.day()).toEqual({ status: 'loading' });

      httpCtrl.expectOne(point).flush({ ...day, items: [] });
    });

    // The screen and the domain decline the same thing (decision 41): a date no schedule
    // covers is a 404, and the screen says so rather than spinning for ever.
    it('reads a day no schedule covers as missing', () => {
      facade.loadDay('market-1', '2026-08-15');

      httpCtrl.expectOne(point).flush(null, { status: 404, statusText: 'Not Found' });

      expect(facade.day()).toEqual({ status: 'missing' });
    });

    it('reads a server error as a failed load, not a day that does not exist', () => {
      facade.loadDay('market-1', '2026-08-15');

      httpCtrl.expectOne(point).flush(null, { status: 500, statusText: 'Server Error' });

      expect(facade.day()).toEqual({ status: 'failed' });
    });

    it('keeps the day on screen when a re-ask for it fails', () => {
      facade.loadDay('market-1', '2026-08-15');
      httpCtrl.expectOne(point).flush({ ...day, items: [] });
      facade.loadDay('market-1', '2026-08-15');

      httpCtrl.expectOne(point).flush(null, { status: 500, statusText: 'Server Error' });

      expect(facade.day()).toMatchObject({ status: 'found' });
    });

    it('lets the day go when a re-ask says it no longer exists', () => {
      facade.loadDay('market-1', '2026-08-15');
      httpCtrl.expectOne(point).flush({ ...day, items: [] });
      facade.loadDay('market-1', '2026-08-15');

      httpCtrl.expectOne(point).flush(null, { status: 404, statusText: 'Not Found' });

      expect(facade.day()).toEqual({ status: 'missing' });
    });

    it('waits again when asked after a day it found missing', () => {
      facade.loadDay('market-1', '2026-08-15');
      httpCtrl.expectOne(point).flush(null, { status: 404, statusText: 'Not Found' });

      facade.loadDay('market-1', '2026-08-15');

      expect(facade.day()).toEqual({ status: 'loading' });
      httpCtrl.expectOne(point).flush({ ...day, items: [] });
    });

    // The phase timer and the tab coming back both re-ask over a screen the vendor is
    // using, so a re-ask must not put a spinner over the day already on it.
    it('keeps the day on screen while re-asking for it', () => {
      facade.loadDay('market-1', '2026-08-15');
      httpCtrl.expectOne(point).flush({ ...day, items: [] });

      facade.loadDay('market-1', '2026-08-15');

      expect(facade.day()).toMatchObject({ status: 'found' });
      httpCtrl.expectOne(point).flush({ ...day, items: [] });
    });

    it('waits for another day asked after it, rather than show the one it has', () => {
      facade.loadDay('market-1', '2026-08-15');
      httpCtrl.expectOne(point).flush({ ...day, items: [] });

      facade.loadDay('market-2', '2026-08-15');

      expect(facade.day()).toEqual({ status: 'loading' });
      httpCtrl.expectOne('/api/market-days/market-2/2026-08-15').flush({ ...day, marketId: 'market-2', items: [] });
    });

    // The slot is a second copy of one day, and it is the copy the live screen renders —
    // so the optimistic patches the vendor's taps make have to reach it (decision 58).
    it('moves the row in the slot too, not only in the list', () => {
      facade.loadDay('market-1', '2026-08-15');
      httpCtrl.expectOne(point).flush({ ...day, phase: 'trading', items: [{ itemId: 'item-1' }] });

      facade.markSoldOut('market-1', '2026-08-15', 'item-1');

      expect(facade.day()).toEqual({
        status: 'found',
        day: new MarketDay({ ...day, phase: 'trading', itemIds: ['item-1'], soldOutItemIds: ['item-1'] }),
      });
      httpCtrl.expectOne(availability('item-1')).flush(null);
    });

    it('keeps it in its own slot, ids kept and the join dropped', () => {
      facade.loadDay('market-1', '2026-08-15');

      httpCtrl.expectOne(point).flush({
        ...day,
        phase: 'trading',
        items: [{ itemId: 'item-1', name: 'Bourguignon', description: '', price: 1300, imageReference: 'v1/x' }],
      });

      expect(facade.day()).toEqual({
        status: 'found',
        day: new MarketDay({ ...day, phase: 'trading', itemIds: ['item-1'] }),
      });
    });
  });

  // A second GET would land after the optimistic patch and overwrite it with a projection
  // that lags the response by 4–275ms, putting the stale menu back.
  it('does not ask again while fresh', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-days/upcoming').flush(asSent([]));

    facade.load();

    httpCtrl.expectNone('/api/market-days/upcoming');
  });

  // Emptiness is a real answer — every day absent, or the schedule run dry — so it must
  // not read as "never fetched" and refetch on every visit.
  it('treats an empty list as fresh', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-days/upcoming').flush({ marketDays: [] });

    facade.load();

    httpCtrl.expectNone('/api/market-days/upcoming');
  });

  describe('going stale when the schedule changes', () => {
    const newSchedule: NewSchedule = {
      market: { name: 'Marché de Monplaisir', codePostal: '69008', town: 'Lyon' },
      days: [{ day: 'TUE', startTime: '08:00', endTime: '13:00' }],
      frequency: { weeks: 1 },
    };

    it('asks for the days again after a market is registered', () => {
      facade.load();
      httpCtrl.expectOne('/api/market-days/upcoming').flush(asSent([]));

      schedules.registerSchedule(newSchedule);
      httpCtrl.expectOne('/api/market-schedules').flush(null);

      facade.load();

      httpCtrl.expectOne('/api/market-days/upcoming');
    });

    it('asks for the days again after a schedule is amended', () => {
      const existing: MarketScheduleView = {
        scheduleId: 'schedule-1',
        marketId: 'market-1',
        market: { name: 'Marché de la Croix-Rousse', codePostal: '69004', town: 'Lyon' },
        startDate: '2026-07-15',
        days: [{ day: 'SAT', startTime: '08:00', endTime: '13:00' }],
        frequency: { weeks: 1 },
      };
      facade.load();
      httpCtrl.expectOne('/api/market-days/upcoming').flush(asSent([]));
      schedules.load();
      httpCtrl.expectOne('/api/market-schedules').flush({ schedules: [existing] });

      schedules.amendSchedule('schedule-1', newSchedule);
      httpCtrl.expectOne('/api/market-schedules/schedule-1').flush(null);

      facade.load();

      httpCtrl.expectOne('/api/market-days/upcoming');
    });

    it('stays fresh when the registration fails', () => {
      facade.load();
      httpCtrl.expectOne('/api/market-days/upcoming').flush(asSent([]));

      schedules.registerSchedule(newSchedule);
      httpCtrl.expectOne('/api/market-schedules').flush(null, { status: 500, statusText: 'Server Error' });

      facade.load();

      httpCtrl.expectNone('/api/market-days/upcoming');
    });
  });

  // The menu is a set replaced whole, so clearing a day is an empty array, not a DELETE.
  it('puts the whole menu for the day', () => {
    facade.setMenu('market-1', '2026-08-15', ['item-2', 'item-1']);

    const req = httpCtrl.expectOne('/api/market-days/market-1/2026-08-15/menu');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ itemIds: ['item-2', 'item-1'] });
  });

  it('puts the formats the menu leaves off along with it', () => {
    facade.setMenu('market-1', '2026-08-15', ['samoussas'], { samoussas: ['twelve'] });

    const req = httpCtrl.expectOne('/api/market-days/market-1/2026-08-15/menu');
    expect(req.request.body).toEqual({ itemIds: ['samoussas'], leftOffVariantIds: { samoussas: ['twelve'] } });
  });

  it('says the menu was not saved when the save fails', () => {
    facade.setMenu('market-1', '2026-08-15', ['item-1']);

    httpCtrl.expectOne('/api/market-days/market-1/2026-08-15/menu').flush(null, { status: 400, statusText: 'Bad Request' });

    expect(TestBed.inject(NotificationsFacade).message()).toBe("Le menu n'a pas été enregistré. Veuillez réessayer.");
  });

  it('patches the saved day in place rather than refetching', async () => {
    facade.load();
    httpCtrl.expectOne('/api/market-days/upcoming').flush(asSent([{ itemId: 'item-1' }]));

    facade.setMenu('market-1', '2026-08-15', ['item-2', 'item-3']);
    httpCtrl.expectOne('/api/market-days/market-1/2026-08-15/menu').flush(null);

    await waitFor(() => expect(facade.days()).toEqual([new MarketDay({ ...day, itemIds: ['item-2', 'item-3'] })]));
    httpCtrl.expectNone('/api/market-days/upcoming');
  });

  it('patches the formats the saved menu leaves off onto its day', async () => {
    facade.load();
    httpCtrl.expectOne('/api/market-days/upcoming').flush(asSent([{ itemId: 'samoussas' }]));

    facade.setMenu('market-1', '2026-08-15', ['samoussas'], { samoussas: ['twelve'] });
    httpCtrl.expectOne('/api/market-days/market-1/2026-08-15/menu').flush(null);

    await waitFor(() => expect(facade.days()[0].menuChoice().offers('samoussas', 'twelve')).toBe(false));
  });

  it('leaves other days alone when one is saved', async () => {
    const other = { ...day, marketId: 'market-2', items: [] };
    facade.load();
    httpCtrl.expectOne('/api/market-days/upcoming').flush({ marketDays: [{ ...day, items: [] }, other] });

    facade.setMenu('market-1', '2026-08-15', ['item-9']);
    httpCtrl.expectOne('/api/market-days/market-1/2026-08-15/menu').flush(null);

    await waitFor(() =>
      expect(facade.days().map(d => ({ marketId: d.marketId(), itemIds: d.menuItemIds() }))).toEqual([
        { marketId: 'market-1', itemIds: ['item-9'] },
        { marketId: 'market-2', itemIds: [] },
      ]),
    );
  });

  // One idempotent route behind both commands (decision 19): a phone retrying on bad
  // market signal must be safe, and {soldOut: true} twice is.
  it('puts the availability change for one item', () => {
    facade.markSoldOut('market-1', '2026-08-15', 'item-1');

    const req = httpCtrl.expectOne(availability('item-1'));
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ soldOut: true });
    req.flush(null);
  });

  it('restores availability through the same route', () => {
    facade.markAvailable('market-1', '2026-08-15', 'item-1');

    const req = httpCtrl.expectOne(availability('item-1'));
    expect(req.request.body).toEqual({ soldOut: false });
    req.flush(null);
  });

  // The moving row is the vendor's receipt, so it cannot wait on market wifi: the patch
  // lands on dispatch and the queue drains behind the UI.
  it('moves the row before the request settles, and never refetches', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-days/upcoming').flush(asSent([{ itemId: 'item-1' }]));

    facade.markSoldOut('market-1', '2026-08-15', 'item-1');

    expect(facade.days()[0].isSoldOut('item-1')).toBe(true);
    httpCtrl.expectOne(availability('item-1')).flush(null);
    expect(facade.days()[0].isSoldOut('item-1')).toBe(true);
    httpCtrl.expectNone('/api/market-days/upcoming');
  });

  // concatMap, deliberately (decision 22): switchMap would cancel the in-flight mark when
  // the next tap lands — three dishes in five seconds and only the last survives.
  it('queues rapid taps instead of cancelling the one in flight', () => {
    facade.markSoldOut('market-1', '2026-08-15', 'item-1');
    facade.markSoldOut('market-1', '2026-08-15', 'item-2');

    httpCtrl.expectNone(availability('item-2'));
    httpCtrl.expectOne(availability('item-1')).flush(null);
    httpCtrl.expectOne(availability('item-2')).flush(null);
  });

  // Silent snap-back, no toast — the row returning is the disclosure, consistent with
  // decision 7's no-toast stance.
  it('snaps the row back when the tap fails', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-days/upcoming').flush(asSent([{ itemId: 'item-1' }]));

    facade.markSoldOut('market-1', '2026-08-15', 'item-1');
    expect(facade.days()[0].isSoldOut('item-1')).toBe(true);

    httpCtrl.expectOne(availability('item-1')).flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.days()[0].isSoldOut('item-1')).toBe(false);
  });

  it('snaps a failed restore back too', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-days/upcoming')
      .flush({ marketDays: [{ ...day, items: [{ itemId: 'item-1' }], soldOutItemIds: ['item-1'] }] });

    facade.markAvailable('market-1', '2026-08-15', 'item-1');
    expect(facade.days()[0].isSoldOut('item-1')).toBe(false);

    httpCtrl.expectOne(availability('item-1')).flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.days()[0].isSoldOut('item-1')).toBe(true);
  });

  describe('a variant’s mark', () => {
    const variantAvailability = (variantId: string) => `/api/market-days/market-1/2026-08-15/items/item-1/variants/${variantId}/availability`;

    it('puts the variant sold out on its own route, its ID URL-encoded', () => {
      facade.markVariantSoldOut('market-1', '2026-08-15', 'item-1', '6 pièces');

      const req = httpCtrl.expectOne(variantAvailability('6%20pi%C3%A8ces'));
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ soldOut: true });
      req.flush(null);
    });

    it('restores the variant through the same route', () => {
      facade.markVariantAvailable('market-1', '2026-08-15', 'item-1', 'six');

      const req = httpCtrl.expectOne(variantAvailability('six'));
      expect(req.request.body).toEqual({ soldOut: false });
      req.flush(null);
    });

    it('moves the variant before the request settles, and never refetches', () => {
      facade.load();
      httpCtrl.expectOne('/api/market-days/upcoming').flush(asSent([{ itemId: 'item-1' }]));

      facade.markVariantSoldOut('market-1', '2026-08-15', 'item-1', 'six');

      expect(facade.days()[0].isVariantSoldOut('item-1', 'six')).toBe(true);
      httpCtrl.expectOne(variantAvailability('six')).flush(null);
      expect(facade.days()[0].isVariantSoldOut('item-1', 'six')).toBe(true);
      httpCtrl.expectNone('/api/market-days/upcoming');
    });

    it('snaps the variant back when its mark fails', () => {
      facade.load();
      httpCtrl.expectOne('/api/market-days/upcoming').flush(asSent([{ itemId: 'item-1' }]));

      facade.markVariantSoldOut('market-1', '2026-08-15', 'item-1', 'six');
      httpCtrl.expectOne(variantAvailability('six')).flush(null, { status: 500, statusText: 'Server Error' });

      expect(facade.days()[0].isVariantSoldOut('item-1', 'six')).toBe(false);
    });

    it('queues behind the marks in flight, a dish’s included', () => {
      facade.markSoldOut('market-1', '2026-08-15', 'item-2');
      facade.markVariantSoldOut('market-1', '2026-08-15', 'item-1', 'six');
      facade.markVariantSoldOut('market-1', '2026-08-15', 'item-1', 'twelve');

      expect(httpCtrl.match(variantAvailability('six'))).toEqual([]);
      httpCtrl.expectOne(availability('item-2')).flush(null);
      httpCtrl.expectOne(variantAvailability('six')).flush(null);
      httpCtrl.expectOne(variantAvailability('twelve')).flush(null);
    });
  });

  // Availability's shape for the same reasons (decision 44): a vendor packing up on bad
  // market signal retries, and {closed: true} twice is safe.
  // Two markets can share a date (decision 25's overlap), so a tap on one stall's dish must
  // leave the other's row alone. The closure pair had this; the marks did not.
  it('marks only the day it was asked about', () => {
    facade.load();
    httpCtrl
      .expectOne('/api/market-days/upcoming')
      .flush({ marketDays: [{ ...day, items: [{ itemId: 'item-1' }] }, { ...day, marketId: 'market-2', items: [{ itemId: 'item-1' }] }] });

    facade.markSoldOut('market-1', '2026-08-15', 'item-1');

    expect(facade.days().map(each => each.isSoldOut('item-1'))).toEqual([true, false]);
    httpCtrl.expectOne(availability('item-1')).flush(null);
  });

  it('puts the closure', () => {
    facade.close('market-1', '2026-08-15');

    const req = httpCtrl.expectOne(closure);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ closed: true });
    req.flush(null);
  });

  it('reopens through the same route', () => {
    facade.reopen('market-1', '2026-08-15');

    const req = httpCtrl.expectOne(closure);
    expect(req.request.body).toEqual({ closed: false });
    req.flush(null);
  });

  it('queues a reopen behind the close still in flight', () => {
    facade.close('market-1', '2026-08-15');
    facade.reopen('market-1', '2026-08-15');

    httpCtrl.expectOne(closure).flush(null);
    httpCtrl.expectOne(closure).flush(null);
  });

  // Decision 38's whole-screen flip is decision 7's receipt at screen scale, so it cannot
  // wait on market wifi either: the vendor packing up sees the stand shut on the tap.
  it('flips the day closed before the request settles, and never refetches', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-days/upcoming').flush(asSent([{ itemId: 'item-1' }]));

    facade.close('market-1', '2026-08-15');

    expect(facade.days()[0].isClosed()).toBe(true);
    httpCtrl.expectOne(closure).flush(null);
    expect(facade.days()[0].isClosed()).toBe(true);
    httpCtrl.expectNone('/api/market-days/upcoming');
  });

  // Silent snap-back, the availability pair's stance (decision 7): the stand coming back
  // open is the disclosure, and a vendor who walked away from a dead connection sees the
  // true state when they look again.
  it('reopens the day when the close fails', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-days/upcoming').flush(asSent([{ itemId: 'item-1' }]));

    facade.close('market-1', '2026-08-15');
    expect(facade.days()[0].isClosed()).toBe(true);

    httpCtrl.expectOne(closure).flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.days()[0].isClosed()).toBe(false);
  });

  // Two markets can share a date (decision 25's overlap), so the patch and its snap-back
  // both have to address one day rather than the vendor's whole list.
  it('closes only the day it was asked about, and snaps only that one back', () => {
    facade.load();
    httpCtrl
      .expectOne('/api/market-days/upcoming')
      .flush({ marketDays: [{ ...day, items: [] }, { ...day, marketId: 'market-2', items: [] }] });

    facade.close('market-1', '2026-08-15');
    expect(facade.days().map(each => each.isClosed())).toEqual([true, false]);

    httpCtrl.expectOne(closure).flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.days().map(each => each.isClosed())).toEqual([false, false]);
  });

  // Its own route, not a widening of the upcoming list: that one looks forward and drops a
  // day at endTime, which is the whole reason the prompt exists (decision 65).
  it('reads the unrated days from their own route', async () => {
    facade.loadUnrated();

    const req = httpCtrl.expectOne('/api/market-days/unrated');
    expect(req.request.method).toBe('GET');
    req.flush({ marketDays: [{ marketId: 'market-1', date: '2026-08-15', day: 'SAT', marketName: 'Le marché' }] });

    await waitFor(() =>
      expect(facade.unrated()).toEqual([
        new UnratedMarketDay({ marketId: 'market-1', date: '2026-08-15', day: 'SAT', marketName: 'Le marché' }),
      ]));
  });

  it('shows the unrated days as loading until they arrive', () => {
    facade.loadUnrated();

    expect(facade.unratedLoading()).toBe(true);
    httpCtrl.expectOne('/api/market-days/unrated').flush({ marketDays: [] });
    expect(facade.unratedLoading()).toBe(false);
  });

  // Arriving at a dashboard that no longer nags is the receipt the bilan needs no toast
  // for (decision 74).
  it('drops the day from the prompt once its bilan is recorded', async () => {
    facade.loadUnrated();
    httpCtrl.expectOne('/api/market-days/unrated').flush({
      marketDays: [
        { marketId: 'market-1', date: '2026-08-15', day: 'SAT', marketName: 'Le marché' },
        { marketId: 'market-2', date: '2026-08-15', day: 'SAT', marketName: 'L\'autre marché' },
      ],
    });

    facade.recordBilan('market-1', '2026-08-15', { 'item-1': 'did_well' }, true);
    httpCtrl.expectOne(bilan).flush(null);

    await waitFor(() => expect(facade.unrated().map(day => day.marketId())).toEqual(['market-2']));
  });

  // The bug the mask exists for: the dashboard re-asks on arrival, the query answers off a
  // projection that lags the response by 4–275ms, and the vendor's own finished bilan came
  // back as *à faire* — and stayed, because nothing reads it again until a refresh.
  it('keeps a day it has just judged hidden while the query still names it', async () => {
    facade.recordBilan('market-1', '2026-08-15', { 'item-1': 'did_well' }, true);
    httpCtrl.expectOne(bilan).flush(null);

    facade.loadUnrated();
    httpCtrl.expectOne('/api/market-days/unrated').flush({
      marketDays: [
        { marketId: 'market-1', date: '2026-08-15', day: 'SAT', marketName: 'Le marché' },
        { marketId: 'market-2', date: '2026-08-15', day: 'SAT', marketName: "L'autre marché" },
      ],
    });

    await waitFor(() => expect(facade.unrated().map(day => day.marketId())).toEqual(['market-2']));
  });

  // The mask is a wait, not a blocklist: the first answer that no longer names the day is
  // the projection catching up, and after it the query is believed again.
  it('believes the query again once it has caught up', async () => {
    facade.recordBilan('market-1', '2026-08-15', { 'item-1': 'did_well' }, true);
    httpCtrl.expectOne(bilan).flush(null);
    facade.loadUnrated();
    httpCtrl.expectOne('/api/market-days/unrated').flush({
      marketDays: [{ marketId: 'market-1', date: '2026-08-15', day: 'SAT', marketName: 'Le marché' }],
    });

    facade.loadUnrated();
    httpCtrl.expectOne('/api/market-days/unrated').flush({ marketDays: [] });
    facade.loadUnrated();
    httpCtrl.expectOne('/api/market-days/unrated').flush({
      marketDays: [{ marketId: 'market-1', date: '2026-08-15', day: 'SAT', marketName: 'Le marché' }],
    });

    await waitFor(() => expect(facade.unrated().map(day => day.marketId())).toEqual(['market-1']));
  });

  // Partial counts as unrated (decision 65), so a query that names it again is right rather
  // than late — and the prompt is the only thing that will tell the vendor.
  it('lets a half-answered bilan come back on the next read', async () => {
    facade.recordBilan('market-1', '2026-08-15', { 'item-1': 'did_well' }, false);
    httpCtrl.expectOne(bilan).flush(null);

    facade.loadUnrated();
    httpCtrl.expectOne('/api/market-days/unrated').flush({
      marketDays: [{ marketId: 'market-1', date: '2026-08-15', day: 'SAT', marketName: 'Le marché' }],
    });

    await waitFor(() => expect(facade.unrated().map(day => day.marketId())).toEqual(['market-1']));
  });

  // A nudge that failed to load is silent, not broken: nothing else on the dashboard
  // depends on it, and the next visit asks again.
  it('stays silent when the unrated days fail to load', async () => {
    facade.loadUnrated();

    httpCtrl.expectOne('/api/market-days/unrated').flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.unrated()).toEqual([]);
    expect(facade.unratedLoading()).toBe(false);
  });

  // Decision 72: setMenu's shape, not the availability pair's — a bilan is bookkeeping in
  // one sitting, so it submits once and the whole set replaces what was there.
  it('puts the whole bilan for the day', () => {
    facade.recordBilan('market-1', '2026-08-15', { 'item-1': 'sold_out', 'item-2': 'did_well' }, true);

    const req = httpCtrl.expectOne(bilan);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ outcomes: { 'item-1': 'sold_out', 'item-2': 'did_well' } });
    req.flush(null);
  });

  // On the response, not on dispatch (decision 74): a whole-set save has nothing to show
  // optimistically that the form is not already showing.
  it('takes the outcomes from the response, without refetching', async () => {
    facade.load();
    httpCtrl.expectOne('/api/market-days/upcoming').flush(asSent([{ itemId: 'item-1' }]));

    facade.recordBilan('market-1', '2026-08-15', { 'item-1': 'did_well' }, true);
    httpCtrl.expectOne(bilan).flush(null);

    await waitFor(() => expect(facade.days()[0].outcomesSoFar([])).toEqual({ 'item-1': 'did_well' }));
    httpCtrl.expectNone('/api/market-days/upcoming');
  });

  // The dashboard, unconditionally: the live screen is a dead end for a day already
  // finished, so the bilan does not share the menu save's conditional exit below.
  it('returns to the dashboard once the bilan is recorded', async () => {
    const router = TestBed.inject(Router);
    facade.recordBilan('market-1', '2026-08-15', { 'item-1': 'did_well' }, true);

    httpCtrl.expectOne(bilan).flush(null);

    await waitFor(() => expect(router.url).toBe('/dashboard'));
  });

  // A failed bilan leaves the form standing with every answer in it, so it must not
  // navigate — the interceptor is what surfaces the error.
  it('stays on the bilan when recording it fails', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/dashboard/markets');

    facade.recordBilan('market-1', '2026-08-15', { 'item-1': 'did_well' }, true);
    httpCtrl.expectOne(bilan).flush(null, { status: 500, statusText: 'Server Error' });

    await waitFor(() => expect(router.url).toBe('/dashboard/markets'));
  });

  it('says the bilan was not saved when recording it fails', () => {
    facade.recordBilan('market-1', '2026-08-15', { 'item-1': 'did_well' }, true);

    httpCtrl.expectOne(bilan).flush(null, { status: 400, statusText: 'Bad Request' });

    expect(TestBed.inject(NotificationsFacade).message()).toBe("Le bilan n'a pas été enregistré. Veuillez réessayer.");
  });

  it('returns to the dashboard once the menu is saved', async () => {
    const router = TestBed.inject(Router);
    facade.setMenu('market-1', '2026-08-15', []);

    httpCtrl.expectOne('/api/market-days/market-1/2026-08-15/menu').flush(null);

    await waitFor(() => expect(router.url).toBe('/dashboard'));
  });

  // The editor has two doorways now (decision 10, and decision 51's unplanned today), so
  // its exit mirrors the card's own gate rather than always landing on the dashboard: a
  // vendor who added a tray mid-market goes back to the screen they were running the day on.
  it('returns to the live screen when the day it saved is today', async () => {
    const router = TestBed.inject(Router);
    facade.load();
    httpCtrl.expectOne('/api/market-days/upcoming').flush({ marketDays: [{ ...day, phase: 'due', items: [] }] });

    facade.setMenu('market-1', '2026-08-15', ['item-1']);
    httpCtrl.expectOne('/api/market-days/market-1/2026-08-15/menu').flush(null);

    await waitFor(() => expect(router.url).toBe('/dashboard/market/market-1/2026-08-15/live'));
  });

  it('stops loading and stays empty when the request fails', () => {
    facade.load();

    httpCtrl.expectOne('/api/market-days/upcoming').flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.loading()).toBe(false);
    expect(facade.days()).toEqual([]);
  });

  it('says its load failed when the request fails', () => {
    facade.load();

    httpCtrl.expectOne('/api/market-days/upcoming').flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.failed()).toBe(true);
  });

  it('stops saying its load failed once asked again', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-days/upcoming').flush(null, { status: 500, statusText: 'Server Error' });

    facade.load();

    expect(facade.failed()).toBe(false);
    httpCtrl.expectOne('/api/market-days/upcoming').flush({ marketDays: [] });
  });

  // A failed load must not read as fresh, or the dashboard stays empty for the whole
  // session; the next screen visit retries instead.
  it('asks again after a failed load', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-days/upcoming').flush(null, { status: 500, statusText: 'Server Error' });

    facade.load();

    httpCtrl.expectOne('/api/market-days/upcoming');
  });
});
