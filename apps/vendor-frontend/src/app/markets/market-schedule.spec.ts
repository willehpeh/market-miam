import { onTestFinished, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { waitFor } from '@testing-library/angular';
import { provideRouter, Router } from '@angular/router';
import { provideState, provideStore } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MarketSchedules, MarketScheduleView, NewSchedule } from './market-schedules';
import { HttpMarketSchedules } from './http.market-schedules';
import { marketScheduleFeature } from './market-schedule.state';
import { MarketScheduleEffects } from './market-schedule.effects';
import { MarketScheduleFacade } from './market-schedule.facade';
import { StoreMarketScheduleFacade } from './store.market-schedule.facade';
import { provideNotifications } from '../core/notifications/notifications.providers';
import { NotificationsFacade } from '../core/notifications/notifications.facade';

const schedules: MarketScheduleView[] = [
  {
    scheduleId: 'schedule-1',
    marketId: 'market-1',
    market: { name: 'Marché de la Croix-Rousse', codePostal: '69004', town: 'Lyon' },
    startDate: '2026-07-15',
    days: [{ day: 'TUE', startTime: '08:00', endTime: '13:00' }],
    frequency: { weeks: 1 },
  },
];

describe('MarketSchedules', () => {
  let facade: MarketScheduleFacade;
  let httpCtrl: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: MarketSchedules, useClass: HttpMarketSchedules },
        provideStore(),
        provideState(marketScheduleFeature),
        provideEffects(MarketScheduleEffects),
        provideHttpClientTesting(),
        provideRouter([{ path: 'dashboard/markets', children: [] }]),
        { provide: MarketScheduleFacade, useClass: StoreMarketScheduleFacade },
        provideNotifications(),
      ],
    });
    facade = TestBed.inject(MarketScheduleFacade);
    httpCtrl = TestBed.inject(HttpTestingController);
    onTestFinished(() => httpCtrl.verify());
  });

  const content: NewSchedule = {
    market: { name: 'Marché de Monplaisir', codePostal: '69008', town: 'Lyon' },
    days: [{ day: 'TUE', startTime: '08:00', endTime: '13:00' }],
    frequency: { weeks: 1 },
  };

  it('requests the schedules when asked to load', () => {
    facade.load();

    const req = httpCtrl.expectOne('/api/market-schedules');
    expect(req.request.method).toBe('GET');
  });

  it('shows as loading until the schedules arrive', () => {
    facade.load();

    httpCtrl.expectOne('/api/market-schedules');
    expect(facade.loading()).toBe(true);
  });

  it('exposes the schedules once loaded', () => {
    facade.load();

    httpCtrl.expectOne('/api/market-schedules').flush({ schedules });

    expect(facade.schedules()).toEqual(schedules);
    expect(facade.loading()).toBe(false);
  });

  it('stops loading and stays empty when the request fails', () => {
    facade.load();

    httpCtrl.expectOne('/api/market-schedules').flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.loading()).toBe(false);
    expect(facade.schedules()).toEqual([]);
  });

  // A second GET would land after an optimistic patch and put the lagging projection
  // back — freshness is the facade's question, not each caller's.
  it('does not ask again while fresh', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-schedules').flush({ schedules });

    facade.load();

    httpCtrl.expectNone('/api/market-schedules');
  });

  // Emptiness is a real answer — a vendor can have retired every schedule — so it must
  // not read as "never fetched" and refetch on every visit.
  it('treats an empty list as fresh', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-schedules').flush({ schedules: [] });

    facade.load();

    httpCtrl.expectNone('/api/market-schedules');
  });

  it('says its load failed when the request fails', () => {
    facade.load();

    httpCtrl.expectOne('/api/market-schedules').flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.failed()).toBe(true);
  });

  it('stops saying its load failed once asked again', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-schedules').flush(null, { status: 500, statusText: 'Server Error' });

    facade.load();

    expect(facade.failed()).toBe(false);
    httpCtrl.expectOne('/api/market-schedules').flush({ schedules });
  });

  // A failed load must not read as fresh, or the list stays empty for the whole session.
  it('asks again after a failed load', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-schedules').flush(null, { status: 500, statusText: 'Server Error' });

    facade.load();

    httpCtrl.expectOne('/api/market-schedules');
  });

  // The add screen is deep-linkable, so an append can land on a cold store; the appended
  // copy is newer than the projection, and a follow-up GET could only clobber it.
  it('does not refetch after a registration lands on a cold store', () => {
    facade.registerSchedule(content);
    httpCtrl.expectOne('/api/market-schedules').flush(null);

    facade.load();

    httpCtrl.expectNone('/api/market-schedules');
  });

  it('posts the assembled schedule, minting ids and stamping today', () => {
    facade.registerSchedule(content);

    const req = httpCtrl.expectOne('/api/market-schedules');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      scheduleId: expect.any(String),
      market: { id: expect.any(String), name: 'Marché de Monplaisir', codePostal: '69008', town: 'Lyon' },
      startDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      days: [{ day: 'TUE', startTime: '08:00', endTime: '13:00' }],
      frequency: { weeks: 1 },
    });
    req.flush(null);
  });

  it('starts a registration today, by the vendor\'s own calendar', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    onTestFinished(() => { vi.useRealTimers(); });
    vi.setSystemTime(new Date(2026, 2, 5, 23, 30));

    facade.registerSchedule(content);

    const req = httpCtrl.expectOne('/api/market-schedules');
    expect(req.request.body.startDate).toBe('2026-03-05');
    req.flush(null);
  });

  it('gives each registration a market of its own', () => {
    facade.registerSchedule(content);
    const first = httpCtrl.expectOne('/api/market-schedules');
    first.flush(null);
    facade.registerSchedule(content);
    const second = httpCtrl.expectOne('/api/market-schedules');
    second.flush(null);

    expect(first.request.body.market.id).not.toBe(second.request.body.market.id);
  });

  it('adds the new schedule after those already loaded', () => {
    seedOneSchedule();

    facade.registerSchedule(content);
    httpCtrl.expectOne('/api/market-schedules').flush(null);

    expect(facade.schedules().map((schedule) => schedule.market.name)).toEqual(['Marché de la Croix-Rousse', 'Marché de Monplaisir']);
  });

  it('inserts the new schedule optimistically on success', () => {
    facade.registerSchedule(content);

    httpCtrl.expectOne('/api/market-schedules').flush(null);

    expect(facade.schedules().map((schedule) => schedule.market.name)).toEqual(['Marché de Monplaisir']);
  });

  it('navigates to the calendar on success', async () => {
    facade.registerSchedule(content);

    httpCtrl.expectOne('/api/market-schedules').flush(null);

    await waitFor(() => expect(TestBed.inject(Router).url).toBe('/dashboard/markets'));
  });

  it('does not insert when registration fails', () => {
    facade.registerSchedule(content);

    httpCtrl.expectOne('/api/market-schedules').flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.schedules()).toEqual([]);
  });

  it('says the market was not added when registration fails', () => {
    facade.registerSchedule(content);

    httpCtrl.expectOne('/api/market-schedules').flush(null, { status: 400, statusText: 'Bad Request' });

    expect(TestBed.inject(NotificationsFacade).message()).toBe("Le marché n'a pas été ajouté. Veuillez réessayer.");
  });

  const amendment: NewSchedule = {
    market: { name: 'Marché Renommé', codePostal: '69001', town: 'Lyon' },
    days: [{ day: 'WED', startTime: '09:00', endTime: '13:00' }],
    frequency: { weeks: 2 },
  };

  function seedOneSchedule() {
    facade.load();
    httpCtrl.expectOne('/api/market-schedules').flush({ schedules });
  }

  it('amends via PUT, preserving the existing ids and start date', () => {
    seedOneSchedule();

    facade.amendSchedule('schedule-1', amendment);

    const req = httpCtrl.expectOne('/api/market-schedules/schedule-1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      scheduleId: 'schedule-1',
      market: { id: 'market-1', name: 'Marché Renommé', codePostal: '69001', town: 'Lyon' },
      startDate: '2026-07-15',
      days: [{ day: 'WED', startTime: '09:00', endTime: '13:00' }],
      frequency: { weeks: 2 },
    });
    req.flush(null);
  });

  it('replaces the schedule optimistically on amend success', () => {
    seedOneSchedule();

    facade.amendSchedule('schedule-1', amendment);
    httpCtrl.expectOne('/api/market-schedules/schedule-1').flush(null);

    expect(facade.schedules().map((schedule) => schedule.market.name)).toEqual(['Marché Renommé']);
  });

  it('replaces only the schedule it amended', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-schedules').flush({
      schedules: [...schedules, { ...schedules[0], scheduleId: 'schedule-2', marketId: 'market-2', market: { ...schedules[0].market, name: 'Marché Saint-Antoine' } }],
    });

    facade.amendSchedule('schedule-1', amendment);
    httpCtrl.expectOne('/api/market-schedules/schedule-1').flush(null);

    expect(facade.schedules().map((schedule) => schedule.market.name)).toEqual(['Marché Renommé', 'Marché Saint-Antoine']);
  });

  it('navigates to the calendar on amend success', async () => {
    seedOneSchedule();

    facade.amendSchedule('schedule-1', amendment);
    httpCtrl.expectOne('/api/market-schedules/schedule-1').flush(null);

    await waitFor(() => expect(TestBed.inject(Router).url).toBe('/dashboard/markets'));
  });

  it('says the market was not changed when the amend fails', () => {
    seedOneSchedule();

    facade.amendSchedule('schedule-1', amendment);
    httpCtrl.expectOne('/api/market-schedules/schedule-1').flush(null, { status: 400, statusText: 'Bad Request' });

    expect(TestBed.inject(NotificationsFacade).message()).toBe("Le marché n'a pas été modifié. Veuillez réessayer.");
  });

  it('does not replace when the amend fails', () => {
    seedOneSchedule();

    facade.amendSchedule('schedule-1', amendment);
    httpCtrl.expectOne('/api/market-schedules/schedule-1').flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.schedules().map((schedule) => schedule.market.name)).toEqual(['Marché de la Croix-Rousse']);
  });
});
