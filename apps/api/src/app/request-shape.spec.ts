import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bootApiTestApp, fixedClock } from './testing/api-test-app';

// The transport gate: a body that isn't the shape the handler reads earns a 400 naming
// the field, never a 500 from deep inside a value object. Shape only — a well-shaped
// body carrying a value the domain refuses is the DomainErrorFilter's 400, not this one.
describe('Request shape', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await bootApiTestApp({ clock: fixedClock });
  });

  afterEach(async () => {
    await app.close();
  });

  const send = (method: 'post' | 'put', url: string, body: unknown) =>
    request(app.getHttpServer())[method](url).set('Authorization', 'Bearer any-token').send(body as object);

  const cases: [description: string, method: 'post' | 'put', url: string, body: unknown, field: string][] = [
    ['a menu without itemIds', 'put', '/market-days/market-1/2026-06-30/menu', {}, 'itemIds'],
    ['a menu whose itemIds is not an array', 'put', '/market-days/market-1/2026-06-30/menu', { itemIds: 'item-1' }, 'itemIds'],
    ['an availability change without soldOut', 'put', '/market-days/market-1/2026-06-30/items/item-1/availability', {}, 'soldOut'],
    ['an availability change whose soldOut is not a boolean', 'put', '/market-days/market-1/2026-06-30/items/item-1/availability', { soldOut: 'oui' }, 'soldOut'],
    ['a closure without closed', 'put', '/market-days/market-1/2026-06-30/closed', {}, 'closed'],
    ['a closure whose closed is not a boolean', 'put', '/market-days/market-1/2026-06-30/closed', { closed: 'oui' }, 'closed'],
    ['a menu holding a non-string id', 'put', '/market-days/market-1/2026-06-30/menu', { itemIds: [7] }, 'itemIds.0'],
    ['an item without a name', 'post', '/catalogue', { itemId: 'item-1', description: 'Mijoté' }, 'name'],
    ['an item whose variants is not an array', 'post', '/catalogue', { itemId: 'item-1', name: 'Bœuf', description: '', variants: 'grande' }, 'variants'],
    ['a variant without a price', 'post', '/catalogue', { itemId: 'item-1', name: 'Bœuf', description: '', variants: [{ name: 'Grande', description: '' }] }, 'variants.0.price'],
    ['a reorder without itemIds', 'put', '/catalogue/order', {}, 'itemIds'],
    ['a revision without a description', 'put', '/catalogue/item-1', { name: 'Bœuf' }, 'description'],
    ['a photo without its reference', 'put', '/catalogue/item-1/photo', {}, 'imageReference'],
    ['a photo signature without its item', 'post', '/catalogue/photo/signature', {}, 'itemId'],
    ['a schedule without its market', 'post', '/market-schedules', { scheduleId: 's1', startDate: '2026-07-01', days: [] }, 'market'],
    ['a schedule whose days is not an array', 'post', '/market-schedules', { scheduleId: 's1', startDate: '2026-07-01', market: marketBody(), days: 'TUE' }, 'days'],
    ['a schedule day without its weekday', 'post', '/market-schedules', { scheduleId: 's1', startDate: '2026-07-01', market: marketBody(), days: [{ startTime: '08:00' }] }, 'days.0.day'],
    ['an amendment without a start date', 'put', '/market-schedules/schedule-1', { market: marketBody(), days: [] }, 'startDate'],
    ['an absence without its range', 'post', '/market-schedules/schedule-1/absences', { from: '2026-07-01' }, 'to'],
    ['a storefront edit without a name', 'put', '/storefront', { description: 'Fresh bread' }, 'name'],
    ['a cover photo with a non-numeric version', 'put', '/storefront/cover-photo', { version: 'seven' }, 'version'],
    ['a carte-price choice without visible', 'put', '/storefront/carte-prices', {}, 'visible'],
    ['a carte-price choice whose visible is not a boolean', 'put', '/storefront/carte-prices', { visible: 'oui' }, 'visible'],
    ['a legal identity without a SIRET', 'put', '/legal-identity', { ...legalIdentityBody(), siret: undefined }, 'siret'],
    ['a legal identity leaving out its médiateur rather than sending null', 'put', '/legal-identity', { ...legalIdentityBody(), mediatorName: undefined }, 'mediatorName'],
    ['a payment account registration without its id', 'post', '/payment-account/registrations', { accountToken: 'accttok_test_1' }, 'registrationId'],
    ['a payment account registration without its account token', 'post', '/payment-account/registrations', { registrationId: 'registration-1' }, 'accountToken'],
    ['a checkout without its market', 'post', '/public/storefront/acme/checkout', { basket: [] }, 'marketId'],
    ['a checkout whose basket is not an array', 'post', '/public/storefront/acme/checkout', { marketId: 'market-1', basket: 'pizza' }, 'basket'],
    ['a basket line without its dish', 'post', '/public/storefront/acme/checkout', { marketId: 'market-1', basket: [{ quantity: 1 }] }, 'basket.0.dishId'],
    ['a basket line whose quantity is not a number', 'post', '/public/storefront/acme/checkout', { marketId: 'market-1', basket: [{ dishId: 'item-1', quantity: 'two' }] }, 'basket.0.quantity'],
    ['a basket line whose quantity is not a whole number', 'post', '/public/storefront/acme/checkout', { marketId: 'market-1', basket: [{ dishId: 'item-1', quantity: 1.5 }] }, 'basket.0.quantity'],
  ];

  it.each(cases)('rejects %s as a 400 naming the field', async (_description, method, url, body, field) => {
    const response = await send(method, url, body).expect(400);

    expect(response.body.statusCode).toBe(400);
    expect(response.body.message).toContain(field);
  });

  it('rejects today’s orders without their market as a 400 naming the field', async () => {
    const response = await request(app.getHttpServer()).get('/orders/today').set('Authorization', 'Bearer any-token').expect(400);

    expect(response.body.message).toContain('market');
  });

  it('tolerates unknown extra fields rather than rejecting them', async () => {
    await send('put', '/market-days/market-1/2026-06-30/menu', { itemIds: [], sentByAnOlderClient: true }).expect(200);
  });
});

function marketBody() {
  return { id: 'market-1', name: 'Marché de Belleville', codePostal: '75011', town: 'Paris' };
}

function legalIdentityBody() {
  return {
    siret: '73282932000074',
    legalName: 'Marie Dupont',
    address: '12 rue des Halles, 92330 Sceaux',
    contactEmail: 'contact@chez-marie.fr',
    phone: '06 12 34 56 78',
    vatRegime: 'assujetti',
    mediatorName: null,
    mediatorUrl: null,
    legalForm: null,
    shareCapital: null,
    registryCity: null,
    legalRepresentative: null,
  };
}
