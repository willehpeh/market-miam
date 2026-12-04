import { onTestFinished } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideState, provideStore } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MarketPrices, MarketPricesView } from './market-prices';
import { HttpMarketPrices } from './http.market-prices';
import { marketPricesFeature } from './market-prices.state';
import { MarketPricesEffects } from './market-prices.effects';
import { MarketPricesFacade } from './market-prices.facade';
import { StoreMarketPricesFacade } from './store.market-prices.facade';
import { provideNotifications } from '../core/notifications/notifications.providers';
import { NotificationsFacade } from '../core/notifications/notifications.facade';

const markets: MarketPricesView[] = [{ marketId: 'market-1', prices: { 'item-1': 1500 } }];

describe('MarketPrices', () => {
  let facade: MarketPricesFacade;
  let httpCtrl: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: MarketPrices, useClass: HttpMarketPrices },
        provideStore(),
        provideState(marketPricesFeature),
        provideEffects(MarketPricesEffects),
        provideHttpClientTesting(),
        { provide: MarketPricesFacade, useClass: StoreMarketPricesFacade },
        provideNotifications(),
      ],
    });
    facade = TestBed.inject(MarketPricesFacade);
    httpCtrl = TestBed.inject(HttpTestingController);
    onTestFinished(() => httpCtrl.verify());
  });

  it('requests every market it prices when asked to load', () => {
    facade.load();

    const req = httpCtrl.expectOne('/api/market-prices');
    expect(req.request.method).toBe('GET');
  });

  it('shows as loading until the prices arrive', () => {
    facade.load();

    httpCtrl.expectOne('/api/market-prices');
    expect(facade.loading()).toBe(true);
  });

  it('hands over a market\'s prices once loaded', () => {
    facade.load();

    httpCtrl.expectOne('/api/market-prices').flush({ markets });

    expect(facade.pricesFor('market-1')()).toEqual({ 'item-1': 1500 });
    expect(facade.loading()).toBe(false);
  });

  // The one call the screen can rely on, so the field it renders is empty rather than
  // seeded from a carte number the market does not charge.
  it('reads a market with no stored prices as one with no prices set', () => {
    facade.load();

    httpCtrl.expectOne('/api/market-prices').flush({ markets });

    expect(facade.pricesFor('market-9')()).toEqual({});
  });

  it('stays empty when the request fails', () => {
    facade.load();

    httpCtrl.expectOne('/api/market-prices').flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.pricesFor('market-1')()).toEqual({});
    expect(facade.loading()).toBe(false);
  });

  it('says its load failed when the request fails', () => {
    facade.load();

    httpCtrl.expectOne('/api/market-prices').flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.failed()).toBe(true);
  });

  it('stops saying its load failed once asked again', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-prices').flush(null, { status: 500, statusText: 'Server Error' });

    facade.load();

    expect(facade.failed()).toBe(false);
    httpCtrl.expectOne('/api/market-prices').flush({ markets });
  });

  it('asks again on the next load after a failed one', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-prices').flush(null, { status: 500, statusText: 'Server Error' });

    facade.load();

    expect(httpCtrl.expectOne('/api/market-prices').request.method).toBe('GET');
  });

  it('sends the whole list to the market it prices', () => {
    facade.setPrices('market-1', { 'item-1': 1500 });

    const req = httpCtrl.expectOne('/api/market-prices/market-1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ prices: { 'item-1': 1500 } });
  });

  it('patches the market it has just saved', () => {
    facade.setPrices('market-1', { 'item-1': 1500 });
    httpCtrl.expectOne('/api/market-prices/market-1').flush(null);

    expect(facade.pricesFor('market-1')()).toEqual({ 'item-1': 1500 });
  });

  it('replaces a market\'s list rather than appending to it', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-prices').flush({ markets });

    facade.setPrices('market-1', { 'item-1': 1700 });
    httpCtrl.expectOne('/api/market-prices/market-1').flush(null);

    expect(facade.pricesFor('market-1')()).toEqual({ 'item-1': 1700 });
  });

  it('leaves the stored list alone when the save fails', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-prices').flush({ markets });

    facade.setPrices('market-1', { 'item-1': 1700 });
    httpCtrl.expectOne('/api/market-prices/market-1').flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.pricesFor('market-1')()).toEqual({ 'item-1': 1500 });
  });

  it('says the prices were not saved when the save fails', () => {
    facade.setPrices('market-1', { 'item-1': 1700 });

    httpCtrl.expectOne('/api/market-prices/market-1').flush(null, { status: 400, statusText: 'Bad Request' });

    expect(TestBed.inject(NotificationsFacade).message()).toBe("Les tarifs n'ont pas été enregistrés. Veuillez réessayer.");
  });

  // A second GET would land after the patch and put the lagging projection back over it.
  it('does not refetch a set it already holds', () => {
    facade.load();
    httpCtrl.expectOne('/api/market-prices').flush({ markets });

    facade.load();

    httpCtrl.verify();
  });
});
