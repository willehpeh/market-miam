import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import {
  Checkpoint,
  CheckpointConflictError,
  DomainEvent,
  EventHandler,
  ProcessorSubscription,
  PostgresCheckpoint,
  PostgresEventStore,
  PostgresUnitOfWork,
} from '@market-miam/event-sourcing';
import { PostgresHarness, startPostgres } from '../../event-sourcing/postgres/testcontainer';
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

// A processor at its essence: handling an event dispatches a command whose handler
// load-then-appends to another stream, through the same store the subscription
// drives. Its handler runs outside the subscription's transaction, so what it appends
// stays whatever becomes of the checkpoint, and it must be safe to repeat: this one
// opens a storefront only once, as the aggregate's guard does.
class OpeningProcessor implements EventHandler {
  constructor(private readonly events: PostgresEventStore) {}

  async handle(): Promise<void> {
    const current = await this.events.load('storefront-v1');
    if (current.length === 0) {
      await this.events.append('storefront-v1', [opened], 0, { vendorId: 'v1' });
    }
  }

  eventTypes(): string[] {
    return ['VendorRegistered'];
  }
}

class OpeningAfterACall implements EventHandler {
  constructor(
    private readonly events: PostgresEventStore,
    private readonly callOutsideService: () => Promise<void>,
  ) {}

  async handle(): Promise<void> {
    await this.callOutsideService();
    const current = await this.events.load('storefront-v1');
    await this.events.append('storefront-v1', [opened], current.length, { vendorId: 'v1' });
  }

  eventTypes(): string[] {
    return ['VendorRegistered'];
  }
}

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

describe('A processor’s appends and its checkpoint, on Postgres', () => {
  it('commits what the handler appends, then the checkpoint', async () => {
    const uow = new PostgresUnitOfWork(pg.pool);
    const events = new PostgresEventStore(pg.pool, uow);
    const checkpoint = new PostgresCheckpoint(uow, 'opens-storefronts');
    await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });

    await processorSubscription(events, new OpeningProcessor(events), checkpoint, uow).poll();

    expect((await events.load('storefront-v1')).map((e) => e.type)).toEqual(['StorefrontOpened']);
    expect(await checkpoint.read()).toBeGreaterThan(0);
  });

  it('keeps what the handler appended when the checkpoint’s move fails, and the retry of a handler safe to repeat appends nothing more', async () => {
    const uow = new PostgresUnitOfWork(pg.pool);
    const events = new PostgresEventStore(pg.pool, uow);
    const processor = new OpeningProcessor(events);
    await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });

    await expect(processorSubscription(events, processor, new StubCheckpoint(), uow).poll()).rejects.toThrow();
    expect((await events.load('storefront-v1')).map((e) => e.type)).toEqual(['StorefrontOpened']);

    const checkpoint = new PostgresCheckpoint(uow, 'opens-storefronts');
    await processorSubscription(events, processor, checkpoint, uow).poll();

    expect((await events.load('storefront-v1')).map((e) => e.type)).toEqual(['StorefrontOpened']);
    expect(await checkpoint.read()).toBeGreaterThan(0);
  });

  it('rolls back the write of an instance whose checkpoint another instance moved during its call', async () => {
    const uow = new PostgresUnitOfWork(pg.pool);
    const events = new PostgresEventStore(pg.pool, uow);
    await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });
    const calls: string[] = [];
    const instance = (callOutsideService: () => Promise<void>): ProcessorSubscription =>
      processorSubscription(events, new OpeningAfterACall(events, callOutsideService), new PostgresCheckpoint(uow, 'opens-storefronts'), uow);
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

  it('needs no second connection: a processor polls to completion on a max-1 pool', async () => {
    const pool = new Pool({ connectionString: pg.connectionString, max: 1 });
    try {
      const uow = new PostgresUnitOfWork(pool);
      const events = new PostgresEventStore(pool, uow);
      const checkpoint = new PostgresCheckpoint(uow, 'opens-storefronts');
      await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });

      await processorSubscription(events, new OpeningProcessor(events), checkpoint, uow).poll();

      expect((await events.load('storefront-v1')).map((e) => e.type)).toEqual(['StorefrontOpened']);
      expect(await checkpoint.read()).toBeGreaterThan(0);
    } finally {
      await pool.end();
    }
  });

  it('holds no connection of the pool while its handler waits on an outside service', async () => {
    const pool = new Pool({ connectionString: pg.connectionString, max: 2 });
    try {
      const uow = new PostgresUnitOfWork(pool);
      const events = new PostgresEventStore(pool, uow);
      await events.append('vendor-v1', [registered], 0, { vendorId: 'v1' });
      let connectionsBusyWhileWaiting: number | undefined;
      const callingAnOutsideService = {
        eventTypes: () => ['VendorRegistered'],
        handle: async () => {
          await new Promise((resolve) => setTimeout(resolve, 20));
          connectionsBusyWhileWaiting = pool.totalCount - pool.idleCount;
        },
      };

      await processorSubscription(events, callingAnOutsideService, new PostgresCheckpoint(uow, 'captures-payments'), uow).poll();

      expect(connectionsBusyWhileWaiting).toBe(0);
    } finally {
      await pool.end();
    }
  });
});
