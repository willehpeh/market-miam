import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Command } from '@nestjs/cqrs';
import { Pool } from 'pg';
import {
  Checkpoint,
  CheckpointConflictError,
  CheckpointedProcessor,
  CommandGateway,
  DomainEvent,
  Processor,
  ProcessorSubscription,
  PostgresCheckpoint,
  PostgresEventStore,
  PostgresUnitOfWork,
} from '@market-miam/event-sourcing';
import { PostgresHarness, startPostgres } from '../../event-sourcing/postgres/testcontainer';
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

class OpenStorefront extends Command<void> {}

@CheckpointedProcessor('opens-storefronts')
class FakeProcessor implements Processor {
  constructor(private readonly callOutsideService: () => Promise<void> = () => Promise.resolve()) {}

  async process(): Promise<Command<unknown>[]> {
    await this.callOutsideService();
    return [new OpenStorefront()];
  }

  eventTypes(): string[] {
    return ['VendorRegistered'];
  }
}

const openingStorefronts = (events: PostgresEventStore): CommandGateway =>
  new FakeCommandGateway().handling(OpenStorefront, {
    execute: async () => {
      const current = await events.load('storefront-v1');
      await events.append('storefront-v1', [opened], current.length, { vendorId: 'v1' });
    },
  });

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

    await processorSubscription(events, new FakeProcessor(), checkpoint, { unitOfWork: uow, commands: openingStorefronts(events) }).poll();

    expect((await events.load('storefront-v1')).map((e) => e.type)).toEqual(['StorefrontOpened']);
    expect(await checkpoint.read()).toBeGreaterThan(0);
  });

  it('keeps nothing a command recorded when the new position cannot be saved, and records it once on the next try', async () => {
    const uow = new PostgresUnitOfWork(pg.pool);
    const events = new PostgresEventStore(pg.pool, uow);
    await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });

    await expect(processorSubscription(events, new FakeProcessor(), new StubCheckpoint(), { unitOfWork: uow, commands: openingStorefronts(events) }).poll()).rejects.toThrow();
    expect(await events.load('storefront-v1')).toEqual([]);

    const checkpoint = new PostgresCheckpoint(uow, 'opens-storefronts');
    await processorSubscription(events, new FakeProcessor(), checkpoint, { unitOfWork: uow, commands: openingStorefronts(events) }).poll();

    expect((await events.load('storefront-v1')).map((e) => e.type)).toEqual(['StorefrontOpened']);
    expect(await checkpoint.read()).toBeGreaterThan(0);
  });

  it('keeps nothing from an api instance that was still calling an outside service while another instance finished the same event', async () => {
    const uow = new PostgresUnitOfWork(pg.pool);
    const events = new PostgresEventStore(pg.pool, uow);
    await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });
    const calls: string[] = [];
    const instance = (callOutsideService: () => Promise<void>): ProcessorSubscription =>
      processorSubscription(events, new FakeProcessor(callOutsideService), new PostgresCheckpoint(uow, 'opens-storefronts'), { unitOfWork: uow, commands: openingStorefronts(events) });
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

  it('records a command once when two api instances handle the same event at the same moment', async () => {
    const uow = new PostgresUnitOfWork(pg.pool);
    const events = new PostgresEventStore(pg.pool, uow);
    await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });
    let bothAreCalling: () => void = () => undefined;
    const theOtherIsCallingToo = new Promise<void>((resolve) => (bothAreCalling = resolve));
    let calling = 0;
    const instance = (): ProcessorSubscription =>
      processorSubscription(
        events,
        new FakeProcessor(async () => {
          calling += 1;
          if (calling === 2) {
            bothAreCalling();
          }
          await theOtherIsCallingToo;
        }),
        new PostgresCheckpoint(uow, 'opens-storefronts'),
        { unitOfWork: uow, commands: openingStorefronts(events) },
      );

    const outcomes = await Promise.allSettled([instance().poll(), instance().poll()]);

    expect(outcomes.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    expect((await events.load('storefront-v1')).map((e) => e.type)).toEqual(['StorefrontOpened']);
  });

  it('needs no second connection: a processor polls to completion on a max-1 pool', async () => {
    const pool = new Pool({ connectionString: pg.connectionString, max: 1 });
    try {
      const uow = new PostgresUnitOfWork(pool);
      const events = new PostgresEventStore(pool, uow);
      const checkpoint = new PostgresCheckpoint(uow, 'opens-storefronts');
      await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });

      await processorSubscription(events, new FakeProcessor(), checkpoint, { unitOfWork: uow, commands: openingStorefronts(events) }).poll();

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
      const waitingOnAnOutsideService = new FakeProcessor(async () => {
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
