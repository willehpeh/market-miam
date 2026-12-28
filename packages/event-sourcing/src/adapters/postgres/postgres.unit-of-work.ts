import { AsyncLocalStorage } from 'node:async_hooks';
import type { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import { UnitOfWork } from '../../ports/unit-of-work';
import { DatabaseUnreachableError } from './database-unreachable.error';
import { Queryable } from './queryable';
import { UnitOfWorkRolledBackError } from './unit-of-work-rolled-back.error';

const leaveItToTheNextQuery = () => undefined;

// A UnitOfWork backed by a real pg transaction, and the Queryable the pg adapters
// run through. transaction() opens BEGIN/COMMIT on a pooled client stashed in
// AsyncLocalStorage; query() routes to that client while inside a transaction, else
// to a connection of its own. One shared instance = one ambient transaction across every adapter that
// enlists through it.
export class PostgresUnitOfWork implements UnitOfWork, Queryable {
  private readonly active = new AsyncLocalStorage<PoolClient>();

  constructor(private readonly pool: Pool) {}

  // A nested transaction() joins the ambient transaction rather than opening a
  // second, independent one (ADR 0037): the owner's verified COMMIT alone decides
  // durability, and an outer rollback discards inner work.
  transaction<T>(fn: () => Promise<T>): Promise<T> {
    return this.onOneConnection(() => fn());
  }

  // Joins the ambient transaction when one exists, whose owner's COMMIT decides
  // durability, or owns a fresh one.
  onOneConnection<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const ambient = this.active.getStore();
    return ambient ? work(ambient) : this.ownTransaction(work);
  }

  query<R extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<QueryResult<R>> {
    const ambient = this.active.getStore();
    return ambient ? ambient.query<R>(text, params) : this.onItsOwnConnection<R>(text, params);
  }

  private async onItsOwnConnection<R extends QueryResultRow>(text: string, params?: unknown[]): Promise<QueryResult<R>> {
    const client = await this.connection();
    try {
      const result = await client.query<R>(text, params);
      this.release(client);
      return result;
    } catch (failure) {
      this.release(client, failure as Error);
      throw failure;
    }
  }

  private async connection(): Promise<PoolClient> {
    const client = await this.pool.connect().catch((cause: unknown) => {
      throw new DatabaseUnreachableError(cause);
    });
    client.on('error', leaveItToTheNextQuery);
    return client;
  }

  private async ownTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.connection();
    try {
      await client.query('BEGIN');
      const result = await this.active.run(client, () => fn(client));
      await this.commitVerified(client);
      this.release(client);
      return result;
    } catch (error) {
      await this.rollBackAndRelease(client);
      throw error;
    }
  }

  private rollBackAndRelease(client: PoolClient): Promise<void> {
    return client.query('ROLLBACK').then(
      () => this.release(client),
      (unanswered: Error) => this.release(client, unanswered),
    );
  }

  private release(client: PoolClient, broken?: Error): void {
    client.off('error', leaveItToTheNextQuery);
    client.release(broken);
  }

  // Postgres resolves COMMIT on an aborted transaction successfully, with a ROLLBACK
  // command tag: an error swallowed inside the work would otherwise read as a durable
  // unit of work (ADR 0034).
  private async commitVerified(client: PoolClient): Promise<void> {
    const commit = await client.query('COMMIT');
    if (commit.command !== 'COMMIT') {
      throw new UnitOfWorkRolledBackError(commit.command);
    }
  }
}
