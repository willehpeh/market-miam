import { onTestFinished } from 'vitest';
import { EnvironmentProviders, makeEnvironmentProviders, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideStore, Store } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { environment } from '../../environments/environment';
import { LoginSuccess } from '../core/auth/auth.state';
import { EventSetAside } from './events-set-aside';
import { EventsSetAsideFacade } from './events-set-aside.facade';

class NotYetBuilt implements EventsSetAsideFacade {
  readonly events = signal<EventSetAside[]>([]);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly acting = signal(false);
  readonly actionFailed = signal<EventSetAside | null>(null);

  load(): void {
    return undefined;
  }

  runAgain(): void {
    return undefined;
  }

  dismiss(): void {
    return undefined;
  }
}

function provideEventsSetAside(): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: EventsSetAsideFacade, useClass: NotYetBuilt }]);
}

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
});
