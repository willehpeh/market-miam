import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';
import type { Pool, PoolClient, QueryResult } from 'pg';
import { DatabaseUnreachableError, PostgresUnitOfWork, UnitOfWorkRolledBackError } from '@market-miam/event-sourcing';

// A pg Pool faked at the wire: every statement lands in `statements`, and COMMIT's
// command tag is scriptable — Postgres resolves COMMIT on an aborted transaction
// successfully with a ROLLBACK tag, which no real driver call can be forced into
// deterministically from a fast test.
function fakePool(commitTag = 'COMMIT', connecting: () => Promise<void> = () => Promise.resolve()) {
  const statements: string[] = [];
  let released = 0;
  let connections = 0;
  const client = Object.assign(new EventEmitter(), {
    query: (text: string) => {
      statements.push(text);
      const command = text === 'COMMIT' ? commitTag : text;
      return Promise.resolve({ command, rows: [] } as unknown as QueryResult);
    },
    release: () => {
      released++;
    },
  }) as unknown as PoolClient;
  const pool = {
    connect: async () => {
      await connecting();
      connections++;
      return client;
    },
  } as unknown as Pool;
  return { pool, client, statements, releasedTimes: () => released, connections: () => connections };
}

function poolWhoseConnectionIsLostMidQuery() {
  const lost = new Error('Connection terminated unexpectedly');
  const errorsNobodyListenedFor: Error[] = [];
  const releasedWith: unknown[] = [];
  const client = Object.assign(new EventEmitter(), {
    query: () => {
      if (client.listenerCount('error') === 0) {
        errorsNobodyListenedFor.push(lost);
      } else {
        client.emit('error', lost);
      }
      return Promise.reject(lost);
    },
    release: (broken?: unknown) => {
      releasedWith.push(broken);
    },
  });
  const pool = { connect: () => Promise.resolve(client) } as unknown as Pool;
  return { pool, client, lost, errorsNobodyListenedFor, releasedWith };
}

describe('PostgresUnitOfWork', () => {
  it('commits the work and returns its result', async () => {
    const { pool, statements } = fakePool();

    const result = await new PostgresUnitOfWork(pool).transaction(async () => 'done');

    expect(result).toBe('done');
    expect(statements).toEqual(['BEGIN', 'COMMIT']);
  });

  it('rolls back and rethrows when the work throws', async () => {
    const { pool, statements, releasedTimes } = fakePool();

    await expect(
      new PostgresUnitOfWork(pool).transaction(async () => {
        throw new Error('handler failed');
      }),
    ).rejects.toThrow('handler failed');

    expect(statements).toEqual(['BEGIN', 'ROLLBACK']);
    expect(releasedTimes()).toBe(1);
  });

  it('refuses a COMMIT that resolves with a ROLLBACK tag instead of reporting success', async () => {
    // An error swallowed inside the transaction aborts it without rethrowing; the
    // verified commit (ADR 0034) is the only thing that stops that reading as durable.
    const { pool, releasedTimes } = fakePool('ROLLBACK');

    await expect(new PostgresUnitOfWork(pool).transaction(async () => 'done')).rejects.toThrow(
      UnitOfWorkRolledBackError,
    );
    expect(releasedTimes()).toBe(1);
  });

  it('onOneConnection outside a transaction owns one: BEGIN, the work, verified COMMIT', async () => {
    const { pool, client, statements, releasedTimes } = fakePool();
    const handed: PoolClient[] = [];

    await new PostgresUnitOfWork(pool).onOneConnection(async (c) => {
      handed.push(c);
      await c.query('WORK');
    });

    expect(handed).toEqual([client]);
    expect(statements).toEqual(['BEGIN', 'WORK', 'COMMIT']);
    expect(releasedTimes()).toBe(1);
  });

  it('onOneConnection inside a transaction joins it: same client, no second BEGIN/COMMIT', async () => {
    const { pool, client, statements } = fakePool();
    const uow = new PostgresUnitOfWork(pool);

    await uow.transaction(async () => {
      await uow.onOneConnection(async (c) => {
        expect(c).toBe(client);
        await c.query('WORK');
      });
    });

    expect(statements).toEqual(['BEGIN', 'WORK', 'COMMIT']);
  });

  it('a nested transaction() joins the ambient one: one client, one BEGIN/COMMIT', async () => {
    const { pool, statements, connections } = fakePool();
    const uow = new PostgresUnitOfWork(pool);

    const result = await uow.transaction(async () => {
      return uow.transaction(async () => {
        await uow.query('WORK');
        return 'inner';
      });
    });

    expect(result).toBe('inner');
    expect(connections()).toBe(1);
    expect(statements).toEqual(['BEGIN', 'WORK', 'COMMIT']);
  });

  it('an outer throw discards work done under a nested transaction()', async () => {
    // The W4 footgun: before ADR 0037 the inner transaction() committed on its own
    // second connection, surviving an outer rollback the caller believed covered it.
    const { pool, statements } = fakePool();
    const uow = new PostgresUnitOfWork(pool);

    await expect(
      uow.transaction(async () => {
        await uow.transaction(async () => {
          await uow.query('WORK');
        });
        throw new Error('outer failed');
      }),
    ).rejects.toThrow('outer failed');

    expect(statements).toEqual(['BEGIN', 'WORK', 'ROLLBACK']);
  });

  it('a query outside a transaction takes a connection of its own and gives it back; inside one, it runs on the transaction’s', async () => {
    const { pool, statements, connections, releasedTimes } = fakePool();
    const uow = new PostgresUnitOfWork(pool);

    await uow.query('OUTSIDE');
    const takenAndGivenBackOutside = [connections(), releasedTimes()];
    await uow.transaction(async () => {
      await uow.query('INSIDE');
    });

    expect(takenAndGivenBackOutside).toEqual([1, 1]);
    expect(statements).toEqual(['OUTSIDE', 'BEGIN', 'INSIDE', 'COMMIT']);
    expect([connections(), releasedTimes()]).toEqual([2, 2]);
  });

  it('rolls back an owned onOneConnection when the work throws', async () => {
    const { pool, statements, releasedTimes } = fakePool();

    await expect(
      new PostgresUnitOfWork(pool).onOneConnection(async () => {
        throw new Error('append failed');
      }),
    ).rejects.toThrow('append failed');

    expect(statements).toEqual(['BEGIN', 'ROLLBACK']);
    expect(releasedTimes()).toBe(1);
  });

  describe('when the pool has no connection to give', () => {
    const noConnectionToGive = () => Promise.reject(new Error('timeout exceeded when trying to connect'));

    it('says the database is unreachable to work that asked for a transaction', async () => {
      const { pool } = fakePool('COMMIT', noConnectionToGive);

      await expect(new PostgresUnitOfWork(pool).transaction(async () => 'done')).rejects.toThrow(DatabaseUnreachableError);
    });

    it('says the database is unreachable to a query made outside a transaction', async () => {
      const { pool } = fakePool('COMMIT', noConnectionToGive);

      await expect(new PostgresUnitOfWork(pool).query('SELECT 1')).rejects.toThrow(DatabaseUnreachableError);
    });
  });

  describe('when the connection is lost while a query runs outside a transaction', () => {
    it('fails that query only: the connection’s error is listened for, where an error nobody listens for stops the process', async () => {
      const { pool, client, lost, errorsNobodyListenedFor } = poolWhoseConnectionIsLostMidQuery();

      await expect(new PostgresUnitOfWork(pool).query('SELECT 1')).rejects.toThrow(lost);

      expect(errorsNobodyListenedFor).toEqual([]);
      expect(client.listenerCount('error')).toBe(0);
    });

    it('gives the connection back as broken, so the pool discards it', async () => {
      const { pool, lost, releasedWith } = poolWhoseConnectionIsLostMidQuery();

      await new PostgresUnitOfWork(pool).query('SELECT 1').catch(() => undefined);

      expect(releasedWith).toEqual([lost]);
    });
  });
});
