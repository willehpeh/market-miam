import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { CommandGateway } from '@market-miam/event-sourcing';
import { EraseVendor } from '@market-miam/vendors';
import { bootApiTestApp, FIXED_NOW } from '../testing/api-test-app';
import { Subscriptions } from '../event-sourcing/subscriptions';

const identity = {
  siret: '73282932000074',
  legalName: 'Chez Marie SARL',
  street: '12 rue des Halles',
  codePostal: '92330',
  town: 'Sceaux',
  contactEmail: 'contact@chez-marie.fr',
  phone: '06 12 34 56 78',
  vatRegime: 'assujetti',
  mediatorName: 'CM2C',
  mediatorUrl: 'https://www.cm2c.net',
  legalForm: 'SARL',
  shareCapital: '5000',
  registryCity: 'Nanterre',
  legalRepresentative: 'Marie Dupont',
};

const provided = { ...identity, vatNumber: 'FR44732829320' };

describe('The vendor providing their legal identity over HTTP', () => {
  let app: INestApplication;

  const authed = (method: 'post' | 'put' | 'get', url: string) =>
    request(app.getHttpServer())[method](url).set('Authorization', 'Bearer any-token');

  beforeEach(async () => {
    app = await bootApiTestApp();
    await authed('post', '/vendors').expect(201);
    await app.get(Subscriptions).drain();
  });

  afterEach(async () => {
    await app.close();
  });

  it('has nothing to show before the vendor provides one', async () => {
    await authed('get', '/legal-identity').expect(404);
  });

  it('shows the vendor the identity they provided', async () => {
    await authed('put', '/legal-identity').send(provided).expect(200);
    await app.get(Subscriptions).drain();

    const response = await authed('get', '/legal-identity').expect(200);

    expect(response.body).toEqual(provided);
  });

  it('reads an EI without société details as nulls', async () => {
    const ei = { ...identity, legalName: 'Marie Dupont', legalForm: null, shareCapital: null, registryCity: null, legalRepresentative: null };
    await authed('put', '/legal-identity').send({ ...ei, vatNumber: 'FR44732829320' }).expect(200);
    await app.get(Subscriptions).drain();

    const response = await authed('get', '/legal-identity').expect(200);

    expect(response.body).toEqual({ ...ei, vatNumber: 'FR44732829320' });
  });

  it('rejects a SIRET that fails its check digit, from the domain', async () => {
    const response = await authed('put', '/legal-identity').send({ ...provided, siret: '73282932000075' }).expect(400);

    expect(response.body.message).toContain('SIRET');
  });

  it.each([
    ['of another SIREN', 'FR44732829321'],
    ['not in the French shape', 'FR4473282932'],
    ['left out by a vendor charging VAT', null],
  ])('rejects a TVA number %s, from the domain', async (_, vatNumber) => {
    await authed('put', '/legal-identity').send({ ...provided, vatNumber }).expect(400);
  });

  describe('once the vendor is erased', () => {
    beforeEach(async () => {
      await authed('put', '/legal-identity').send(provided).expect(200);
      await app.get(Subscriptions).drain();
      await app.get(CommandGateway).execute(new EraseVendor('acme-bakery', FIXED_NOW));
      await app.get(Subscriptions).drain();
    });

    it('shows nothing, even after the view is rebuilt from the log', async () => {
      await authed('get', '/legal-identity').expect(404);

      await app.get(Subscriptions).rebuild('vendor-legal-identity-view');

      await authed('get', '/legal-identity').expect(404);
    });

    it('refuses a new identity', async () => {
      await authed('put', '/legal-identity').send(provided).expect(400);
    });
  });
});
