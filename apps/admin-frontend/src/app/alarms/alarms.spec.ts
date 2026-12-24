import { onTestFinished } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideStore, Store } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { environment } from '../../environments/environment';
import { LoginSuccess } from '../core/auth/auth.state';
import { AlarmListing } from './alarms';
import { AlarmsFacade } from './alarms.facade';
import { provideAlarms } from './alarms.providers';

const ALARMS = `${environment.apiBaseUrl}/api/ops/alarms`;

const WRONG_CODES: AlarmListing = { kind: 'wrong-codes', vendorId: 'acme-bakery', marketId: 'market-1', subdomain: 'acme', stall: 'Acme', market: 'Marché de Belleville', date: '2026-12-19', raisedAt: '2026-12-19T08:40:00.000Z' };

describe('Alarms', () => {
  let facade: AlarmsFacade;
  let api: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideStore(), provideEffects(), provideHttpClient(), provideHttpClientTesting(), provideAlarms()] });
    facade = TestBed.inject(AlarmsFacade);
    api = TestBed.inject(HttpTestingController);
    onTestFinished(() => api.verify());
  });

  it('asks the operator API for the alarms once someone signs in', () => {
    TestBed.inject(Store).dispatch(LoginSuccess({ userId: 'github|1' }));

    expect(api.expectOne(ALARMS).request.method).toBe('GET');
  });

  it('lists the alarms as the API answers them, loading until then', () => {
    facade.load();
    expect(facade.loading()).toBe(true);

    api.expectOne(ALARMS).flush([WRONG_CODES]);

    expect(facade.loading()).toBe(false);
    expect(facade.alarms()).toEqual([WRONG_CODES]);
  });

  it('says its load failed when the API does not answer', () => {
    facade.load();

    api.expectOne(ALARMS).flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.failed()).toBe(true);
    expect(facade.loading()).toBe(false);
  });
});
