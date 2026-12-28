import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Command } from '@nestjs/cqrs';
import { Pool } from 'pg';
import {
  Checkpoint,
  CheckpointConflictError,
  CommandGateway,
  DomainEvent,
  ProcessorSubscription,
  PostgresCheckpoint,
  PostgresEventStore,
  PostgresUnitOfWork,
} from '@market-miam/event-sourcing';
import { PostgresHarness, startPostgres } from '../../event-sourcing/postgres/testcontainer';
import { FakeProcessor } from '../../event-sourcing/fake-processor';
import { FakeCommandGateway } from '../../fake-command-gateway';
import { processorSubscription } from '../../processor-subscription';

let pg: PostgresHarness;

beforeAll(async () => {
  pg = await startPostgres();
});

afterAll(async () => {
  await pg?.stop();
});

beforeEach(async () => {
  await pg.reset();
});

const registered: DomainEvent = { type: 'VendorRegistered', payload: { vendorId: 'v1' }, version: 1 };
const opened: DomainEvent = { type: 'StorefrontOpened', payload: { vendorId: 'v1' }, version: 1 };

class OpenStorefront extends Command<void> {
  constructor(readonly stream = 'storefront-v1') {
    super();
  }
}

class FailToRecord extends Command<void> {}

const opensAStorefront = (callOutsideService?: () => Promise<void>): FakeProcessor =>
  new FakeProcessor(['VendorRegistered'], () => [new OpenStorefront()], callOutsideService);

const openingStorefronts = (events: PostgresEventStore): CommandGateway =>
  new FakeCommandGateway()
    .handling(OpenStorefront, {
      execute: async ({ stream }) => {
        const current = await events.load(stream);
        await events.append(stream, [opened], current.length, { vendorId: 'v1' });
      },
    })
    .handling(FailToRecord, { execute: () => Promise.reject(new Error('the command failed')) });

class StubCheckpoint implements Checkpoint {
  read(): Promise<number> {
    return Promise.resolve(0);
  }
  advance(): Promise<void> {
    return Promise.reject(new Error('checkpoint advance failed'));
  }
  reset(): Promise<void> {
    return Promise.reject(new Error('checkpoint reset failed'));
  }
}

describe('What a processor’s commands record, and its position in the event log, on Postgres', () => {
  it('saves what a command recorded and the processor’s new position together', async () => {
    const uow = new PostgresUnitOfWork(pg.pool);
    const events = new PostgresEventStore(pg.pool, uow);
    const checkpoint = new PostgresCheckpoint(uow, 'opens-storefronts');
    await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });

    await processorSubscription(events, opensAStorefront(), checkpoint, { unitOfWork: uow, commands: openingStorefronts(events) }).poll();

    expect((await events.load('storefront-v1')).map((e) => e.type)).toEqual(['StorefrontOpened']);
    expect(await checkpoint.read()).toBeGreaterThan(0);
  });

  it('keeps nothing a command recorded when the new position cannot be saved, and records it once on the next try', async () => {
    const uow = new PostgresUnitOfWork(pg.pool);
    const events = new PostgresEventStore(pg.pool, uow);
    await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });

    await expect(processorSubscription(events, opensAStorefront(), new StubCheckpoint(), { unitOfWork: uow, commands: openingStorefronts(events) }).poll()).rejects.toThrow();
    expect(await events.load('storefront-v1')).toEqual([]);

    const checkpoint = new PostgresCheckpoint(uow, 'opens-storefronts');
    await processorSubscription(events, opensAStorefront(), checkpoint, { unitOfWork: uow, commands: openingStorefronts(events) }).poll();

    expect((await events.load('storefront-v1')).map((e) => e.type)).toEqual(['StorefrontOpened']);
    expect(await checkpoint.read()).toBeGreaterThan(0);
  });

  it('keeps nothing from an api instance that was still calling an outside service while another instance finished the same event', async () => {
    const uow = new PostgresUnitOfWork(pg.pool);
    const events = new PostgresEventStore(pg.pool, uow);
    await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });
    const calls: string[] = [];
    const instance = (callOutsideService: () => Promise<void>): ProcessorSubscription =>
      processorSubscription(events, opensAStorefront(callOutsideService), new PostgresCheckpoint(uow, 'opens-storefronts'), { unitOfWork: uow, commands: openingStorefronts(events) });
    const anotherInstance = instance(async () => {
      calls.push('another instance');
    });
    const staleInstance = instance(async () => {
      calls.push('stale instance');
      await anotherInstance.poll();
    });

    await expect(staleInstance.poll()).rejects.toThrow(CheckpointConflictError);

    expect(calls).toEqual(['stale instance', 'another instance']);
    expect((await events.load('storefront-v1')).map((e) => e.type)).toEqual(['StorefrontOpened']);
  });

  it('keeps what one api instance recorded, and nothing of the other, when two handle the same event at the same moment', async () => {
    const uow = new PostgresUnitOfWork(pg.pool);
    const events = new PostgresEventStore(pg.pool, uow);
    await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });
    let bothAreCalling: () => void = () => undefined;
    const theOtherIsCallingToo = new Promise<void>((resolve) => (bothAreCalling = resolve));
    let calling = 0;
    const callOutsideService = async (): Promise<void> => {
      calling += 1;
      if (calling === 2) {
        bothAreCalling();
      }
      await theOtherIsCallingToo;
    };
    const instanceRecordingIn = (stream: string): ProcessorSubscription =>
      processorSubscription(
        events,
        new FakeProcessor(['VendorRegistered'], () => [new OpenStorefront(stream)], callOutsideService),
        new PostgresCheckpoint(uow, 'opens-storefronts'),
        { unitOfWork: uow, commands: openingStorefronts(events) },
      );

    const outcomes = await Promise.allSettled([instanceRecordingIn('one-instance').poll(), instanceRecordingIn('the-other-instance').poll()]);

    expect(outcomes.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    expect([...(await events.load('one-instance')), ...(await events.load('the-other-instance'))].map((e) => e.type)).toEqual(['StorefrontOpened']);
  });

  it('keeps nothing an earlier command recorded when a later command of the same event fails', async () => {
    const uow = new PostgresUnitOfWork(pg.pool);
    const events = new PostgresEventStore(pg.pool, uow);
    const checkpoint = new PostgresCheckpoint(uow, 'opens-storefronts');
    await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });
    const opensThenFails = new FakeProcessor(['VendorRegistered'], () => [new OpenStorefront(), new FailToRecord()]);

    await expect(processorSubscription(events, opensThenFails, checkpoint, { unitOfWork: uow, commands: openingStorefronts(events) }).poll()).rejects.toThrow(
      'the command failed',
    );

    expect(await events.load('storefront-v1')).toEqual([]);
    expect(await checkpoint.read()).toBe(0);
  });

  it('needs no second connection: a processor polls to completion on a max-1 pool', async () => {
    const pool = new Pool({ connectionString: pg.connectionString, max: 1 });
    try {
      const uow = new PostgresUnitOfWork(pool);
      const events = new PostgresEventStore(pool, uow);
      const checkpoint = new PostgresCheckpoint(uow, 'opens-storefronts');
      await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });

      await processorSubscription(events, opensAStorefront(), checkpoint, { unitOfWork: uow, commands: openingStorefronts(events) }).poll();

      expect((await events.load('storefront-v1')).map((e) => e.type)).toEqual(['StorefrontOpened']);
      expect(await checkpoint.read()).toBeGreaterThan(0);
    } finally {
      await pool.end();
    }
  });

  it('uses no database connection while the processor waits on an outside service', async () => {
    const pool = new Pool({ connectionString: pg.connectionString, max: 2 });
    try {
      const uow = new PostgresUnitOfWork(pool);
      const events = new PostgresEventStore(pool, uow);
      await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });
      let connectionsBusyWhileWaiting: number | undefined;
      const waitingOnAnOutsideService = opensAStorefront(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        connectionsBusyWhileWaiting = pool.totalCount - pool.idleCount;
      });

      await processorSubscription(events, waitingOnAnOutsideService, new PostgresCheckpoint(uow, 'opens-storefronts'), { unitOfWork: uow, commands: openingStorefronts(events) }).poll();

      expect(connectionsBusyWhileWaiting).toBe(0);
    } finally {
      await pool.end();
    }
  });
});
