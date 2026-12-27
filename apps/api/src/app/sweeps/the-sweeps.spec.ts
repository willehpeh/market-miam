import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { EventStore } from '@market-miam/event-sourcing';
import { UnansweredOrdersStore, UncollectedOrdersStore } from '@market-miam/ordering';
import { apiTestModule, FIXED_NOW, fixedClock, startApp } from '../testing/api-test-app';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { registerSpanCapture } from '../testing/span-capture';
import { SweepTime } from '../testing/sweep-time';

const exporter = registerSpanCapture();

describe('The api’s sweeps', () => {
  const YESTERDAY = '2026-06-22';
  let app: INestApplication;
  let sweepTime: SweepTime;

  const sweepNamed = async (name: string) => {
    const { body } = await request(app.getHttpServer()).get('/health');
    return body.sweeps.find((sweep: { name: string }) => sweep.name === name);
  };

  beforeEach(async () => {
    exporter.reset();
    sweepTime = new SweepTime();
    app = await startApp(apiTestModule({ clock: fixedClock, sweepTime }));
  });

  afterEach(async () => {
    await app.close();
  });

  it('are all four on the health route, the two erasures beside the two order deadlines', async () => {
    const response = await request(app.getHttpServer()).get('/health').expect(200);

    const names = response.body.sweeps.map(({ name }: { name: string }) => name);
    expect(names.sort()).toEqual(['CustomerDetailsSweep', 'ShredSweep', 'UnansweredOrdersSweep', 'UncollectedOrdersSweep']);
  });

  describe('each at its own cadence', () => {
    const passesOf = (command: string) => exporter.getFinishedSpans().filter(({ name }) => name === command).length;
    const passesSoFar = async () => {
      await app.get(Subscriptions).drain();
      return {
        expiries: passesOf('ExpireUnansweredOrders'),
        daysEnds: passesOf('EndUncollectedOrders'),
        erasures: passesOf('EraseCustomerDetails'),
      };
    };

    it('expire at boot and end the days half a minute later, so the two do not start on an order book together', async () => {
      sweepTime.halfAMinutePasses();
      expect(await passesSoFar()).toMatchObject({ expiries: 1, daysEnds: 0 });

      sweepTime.halfAMinutePasses();
      expect(await passesSoFar()).toMatchObject({ expiries: 1, daysEnds: 1 });
    });

    it('expire and end the days once a minute, and erase customers’ details once an hour', async () => {
      sweepTime.aMinutePasses();
      await passesSoFar();
      sweepTime.aMinutePasses();
      await passesSoFar();
      sweepTime.aMinutePasses();
      expect(await passesSoFar()).toEqual({ expiries: 3, daysEnds: 3, erasures: 1 });

      sweepTime.anHourPasses();
      expect(await passesSoFar()).toMatchObject({ erasures: 2 });
    });

    it('stop with the api', async () => {
      sweepTime.aMinutePasses();
      await passesSoFar();

      await app.close();
      sweepTime.aMinutePasses();
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(passesOf('ExpireUnansweredOrders')).toBe(1);
    });
  });

  it('counts an order not expired against the sweep of unanswered orders', async () => {
    await app.get(UnansweredOrdersStore).add({
      vendorId: 'vendor-1', marketId: 'market-1', date: YESTERDAY, orderId: 'order-its-book-never-recorded', answerBy: '2026-06-22T10:00:00.000Z',
    });

    sweepTime.aMinutePasses();
    await app.get(Subscriptions).drain();

    expect(await sweepNamed('UnansweredOrdersSweep')).toEqual(expect.objectContaining({ subjectsFailing: 1, mostTriesFailedInARow: 1 }));
  });

  it('traces an order not expired with its vendor’s day, so its order book can be found', async () => {
    await app.get(UnansweredOrdersStore).add({
      vendorId: 'vendor-1', marketId: 'market-1', date: YESTERDAY, orderId: 'order-its-book-never-recorded', answerBy: '2026-06-22T10:00:00.000Z',
    });

    sweepTime.aMinutePasses();
    await app.get(Subscriptions).drain();

    const failures = exporter.getFinishedSpans().filter(({ name }) => name === 'sweep failure');
    expect(failures.map(({ attributes }) => attributes['sweep.subject'])).toEqual([`vendor-1/market-1/${YESTERDAY}/order-its-book-never-recorded`]);
  });

  it('counts a vendor’s day not ended against the sweep of uncollected orders, and traces it by vendor, market and date', async () => {
    const anAnswerToNoOrder = {
      type: 'OrderAccepted',
      payload: { orderId: 'order-never-placed', marketId: 'market-1', date: YESTERDAY, paymentId: 'pi_test_1', accountId: 'acct_test_1', acceptedAt: FIXED_NOW },
      version: 1,
    };
    await app.get(EventStore).append(`ordering-order-book/vendor-1/market-1/${YESTERDAY}`, [anAnswerToNoOrder], 0, { vendorId: 'vendor-1' });
    await app.get(UncollectedOrdersStore).add({ vendorId: 'vendor-1', marketId: 'market-1', date: YESTERDAY, orderId: 'order-never-placed' });

    sweepTime.aMinutePasses();
    await app.get(Subscriptions).drain();

    expect(await sweepNamed('UncollectedOrdersSweep')).toEqual(expect.objectContaining({ subjectsFailing: 1, mostTriesFailedInARow: 1 }));
    const failures = exporter.getFinishedSpans().filter(({ name }) => name === 'sweep failure');
    expect(failures.map(({ attributes }) => attributes['sweep.subject'])).toEqual([`vendor-1/market-1/${YESTERDAY}`]);
  });
});
