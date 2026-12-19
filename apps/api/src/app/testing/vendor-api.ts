import { INestApplication } from '@nestjs/common';
import request, { Test } from 'supertest';
import { FakeTokenVerifier } from './fake-token-verifier';

type Verb = 'get' | 'post' | 'put' | 'delete';

// The vendor API as the vendor app calls it, signed in as one vendor (ADR 0064).
export class VendorApi {
  private readonly token: string;

  constructor(
    private readonly app: INestApplication,
    vendorId: string,
    email: string,
  ) {
    this.token = FakeTokenVerifier.tokenFor(vendorId, email);
  }

  register(): Test {
    return this.call('post', '/vendors');
  }

  storefront(): Test {
    return this.call('get', '/storefront');
  }

  editStorefront(information: { name: string; description: string; phone?: string }): Test {
    return this.call('put', '/storefront').send(information);
  }

  setCoverPhoto(version: number): Test {
    return this.call('put', '/storefront/cover-photo').send({ version });
  }

  addItem(item: object): Test {
    return this.call('post', '/catalogue').send(item);
  }

  reviseItem(itemId: string, revision: object): Test {
    return this.call('put', `/catalogue/${itemId}`).send(revision);
  }

  retireItem(itemId: string): Test {
    return this.call('delete', `/catalogue/${itemId}`);
  }

  catalogue(): Test {
    return this.call('get', '/catalogue');
  }

  setVatRates(rates: { usualVatBasisPoints: number; dishVatBasisPoints: Record<string, number> }): Test {
    return this.call('put', '/catalogue/vat-rates').send(rates);
  }

  registerSchedule(schedule: object): Test {
    return this.call('post', '/market-schedules').send(schedule);
  }

  schedules(): Test {
    return this.call('get', '/market-schedules');
  }

  declareAbsence(scheduleId: string, absence: { from: string; to: string }): Test {
    return this.call('post', `/market-schedules/${scheduleId}/absences`).send(absence);
  }

  upcomingMarketDays(): Test {
    return this.call('get', '/market-days/upcoming');
  }

  setMenu(marketId: string, date: string, itemIds: string[]): Test {
    return this.call('put', `/market-days/${marketId}/${date}/menu`).send({ itemIds });
  }

  closeDay(marketId: string, date: string): Test {
    return this.call('put', `/market-days/${marketId}/${date}/closed`).send({ closed: true });
  }

  reopenDay(marketId: string, date: string): Test {
    return this.call('put', `/market-days/${marketId}/${date}/closed`).send({ closed: false });
  }

  pauseOnlineOrders(marketId: string, date: string, minutes?: number): Test {
    return this.call('post', `/market-days/${marketId}/${date}/pause`).send(minutes === undefined ? {} : { minutes });
  }

  resumeOnlineOrders(marketId: string, date: string): Test {
    return this.call('post', `/market-days/${marketId}/${date}/resume`);
  }

  pauseTodaysOnlineOrders(marketId: string, minutes?: number): Test {
    return this.call('post', `/orders/today/${marketId}/pause`).send(minutes === undefined ? {} : { minutes });
  }

  resumeTodaysOnlineOrders(marketId: string): Test {
    return this.call('post', `/orders/today/${marketId}/resume`);
  }

  todaysOnlineOrdersPause(marketId: string): Test {
    return this.call('get', `/orders/today/${marketId}/pause`);
  }

  marketDay(marketId: string, date: string): Test {
    return this.call('get', `/market-days/${marketId}/${date}`);
  }

  markSoldOut(marketId: string, date: string, itemId: string): Test {
    return this.call('put', this.dishAvailability(marketId, date, itemId)).send({ soldOut: true });
  }

  markAvailable(marketId: string, date: string, itemId: string): Test {
    return this.call('put', this.dishAvailability(marketId, date, itemId)).send({ soldOut: false });
  }

  markVariantSoldOut(marketId: string, date: string, itemId: string, variantId: string): Test {
    return this.call('put', this.variantAvailability(marketId, date, itemId, variantId)).send({ soldOut: true });
  }

  markVariantAvailable(marketId: string, date: string, itemId: string, variantId: string): Test {
    return this.call('put', this.variantAvailability(marketId, date, itemId, variantId)).send({ soldOut: false });
  }

  provideLegalIdentity(identity: object): Test {
    return this.call('put', '/legal-identity').send(identity);
  }

  legalIdentity(): Test {
    return this.call('get', '/legal-identity');
  }

  publish(): Test {
    return this.call('post', '/storefront/publish');
  }

  startPaymentAccountRegistration(registration: { registrationId: string; accountToken: string }): Test {
    return this.call('post', '/payment-account/registrations').send(registration);
  }

  paymentAccount(): Test {
    return this.call('get', '/payment-account');
  }

  onboardingLink(): Test {
    return this.call('post', '/payment-account/onboarding-link');
  }

  dashboardLink(): Test {
    return this.call('post', '/payment-account/dashboard-link');
  }

  todaysOrders(marketId: string): Test {
    return this.call('get', '/orders/today').query({ market: marketId });
  }

  acceptOrder(marketId: string, orderId: string): Test {
    return this.call('post', `/orders/today/${marketId}/${orderId}/accept`);
  }

  refuseOrder(marketId: string, orderId: string): Test {
    return this.call('post', `/orders/today/${marketId}/${orderId}/refuse`);
  }

  enterCode(marketId: string, code: string): Test {
    return this.call('post', `/orders/today/${marketId}/enter-code`).send({ code });
  }

  handOverWithoutCode(marketId: string, orderId: string): Test {
    return this.call('post', `/orders/today/${marketId}/${orderId}/hand-over-without-code`);
  }

  private dishAvailability(marketId: string, date: string, itemId: string): string {
    return `/market-days/${marketId}/${date}/items/${itemId}/availability`;
  }

  private variantAvailability(marketId: string, date: string, itemId: string, variantId: string): string {
    return `/market-days/${marketId}/${date}/items/${itemId}/variants/${encodeURIComponent(variantId)}/availability`;
  }

  private call(verb: Verb, path: string): Test {
    return request(this.app.getHttpServer())[verb](path).set('Authorization', `Bearer ${this.token}`);
  }
}
