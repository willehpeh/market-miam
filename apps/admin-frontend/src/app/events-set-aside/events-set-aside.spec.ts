import { onTestFinished } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideStore, Store } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { environment } from '../../environments/environment';
import { LoginSuccess } from '../core/auth/auth.state';
import { EventSetAside } from './events-set-aside';
import { EventsSetAsideFacade } from './events-set-aside.facade';
import { provideEventsSetAside } from './events-set-aside.providers';

const EVENTS_SET_ASIDE = `${environment.apiBaseUrl}/api/ops/events-set-aside`;

const CAPTURE: EventSetAside = {
  processor: 'captures-payments',
  position: 412,
  tries: 7,
  setAsideAt: '2026-12-27T09:00:00.000Z',
  error: { type: 'CaptureRefusedError', code: 'payment_intent_unexpected_state' },
  eventType: 'OrderAccepted',
  vendorId: 'acme-bakery',
};

describe('Events set aside', () => {
  let facade: EventsSetAsideFacade;
  let api: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideStore(), provideEffects(), provideHttpClient(), provideHttpClientTesting(), provideEventsSetAside()],
    });
    facade = TestBed.inject(EventsSetAsideFacade);
    api = TestBed.inject(HttpTestingController);
    onTestFinished(() => api.verify());
  });

  it('asks the operator API for the events set aside once someone signs in', () => {
    TestBed.inject(Store).dispatch(LoginSuccess({ userId: 'github|1' }));

    expect(api.expectOne(EVENTS_SET_ASIDE).request.method).toBe('GET');
  });

  it('lists the events set aside as the API answers them, loading until then', () => {
    facade.load();
    expect(facade.loading()).toBe(true);

    api.expectOne(EVENTS_SET_ASIDE).flush([CAPTURE]);

    expect(facade.loading()).toBe(false);
    expect(facade.events()).toEqual([CAPTURE]);
  });

  it('says its load failed when the API does not answer', () => {
    facade.load();

    api.expectOne(EVENTS_SET_ASIDE).flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.failed()).toBe(true);
    expect(facade.loading()).toBe(false);
  });

  it('asks the API to run an event again, then reads the list again, whichever way the run ended', () => {
    facade.runAgain(CAPTURE);
    expect(facade.acting()).toBe(true);

    const run = api.expectOne(`${EVENTS_SET_ASIDE}/captures-payments/412/run`);
    expect(run.request.method).toBe('POST');
    run.flush({ outcome: 'failed' });

    api.expectOne(EVENTS_SET_ASIDE).flush([{ ...CAPTURE, tries: 8 }]);
    expect(facade.acting()).toBe(false);
    expect(facade.events()).toEqual([{ ...CAPTURE, tries: 8 }]);
  });

  it('asks the API to dismiss an event, then reads the list again', () => {
    facade.dismiss(CAPTURE);
    expect(facade.acting()).toBe(true);

    const dismissal = api.expectOne(`${EVENTS_SET_ASIDE}/captures-payments/412`);
    expect(dismissal.request.method).toBe('DELETE');
    dismissal.flush(null, { status: 204, statusText: 'No Content' });

    api.expectOne(EVENTS_SET_ASIDE).flush([]);
    expect(facade.acting()).toBe(false);
    expect(facade.events()).toEqual([]);
  });

  it('says which event could not be run again or dismissed when the API does not answer, until the next try', () => {
    facade.dismiss(CAPTURE);
    api.expectOne(`${EVENTS_SET_ASIDE}/captures-payments/412`).flush(null, { status: 500, statusText: 'Server Error' });
    expect(facade.actionFailed()).toEqual(CAPTURE);
    expect(facade.acting()).toBe(false);

    facade.runAgain(CAPTURE);

    expect(facade.actionFailed()).toBeNull();
    api.expectOne(`${EVENTS_SET_ASIDE}/captures-payments/412/run`).flush({ outcome: 'handled' });
    api.expectOne(EVENTS_SET_ASIDE).flush([]);
  });
});
