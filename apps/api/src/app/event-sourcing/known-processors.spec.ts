import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bootApiTestApp } from '../testing/api-test-app';

const KNOWN_PROCESSORS = [
  'captures-payments',
  'checks-payment-accounts',
  'closes-vendor-accounts',
  'creates-payment-accounts',
  'emails-customers',
  'emails-operator',
  'emails-vendors',
  'erases-vendors',
  'forwards-market-day-closures',
  'forwards-sold-out-dishes',
  'opens-storefronts',
  'opens-vendor-accounts',
  'refunds-forfeited-orders',
  'refunds-payments-captured-by-hand',
  'releases-holds',
  'withdraws-held-orders',
];

const A_NEW_NAME_STARTS_FROM_THE_FIRST_EVENT =
  'A processor with a name that has no checkpoint acts on every event since the first. Decide where this one starts: ' +
  'if not from the first event, ship a migration that inserts its checkpoint at the head of the log. Then list its name here.';

interface SubscriptionOnTheHealthRoute {
  name: string;
  kind: string;
}

describe('The processors', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await bootApiTestApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it('are each known by name, so that none is added or renamed without deciding where it starts', async () => {
    const { body } = await request(app.getHttpServer()).get('/health');
    const subscriptions: SubscriptionOnTheHealthRoute[] = body.subscriptions;

    const processors = subscriptions.filter(({ kind }) => kind === 'processor').map(({ name }) => name).sort();

    expect(processors, A_NEW_NAME_STARTS_FROM_THE_FIRST_EVENT).toEqual(KNOWN_PROCESSORS);
  });
});
