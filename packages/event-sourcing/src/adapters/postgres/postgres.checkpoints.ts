import { Progress } from '../../domain/progress';
import { Checkpoint } from '../../ports/checkpoint';
import { Checkpoints } from '../../ports/checkpoints';
import { PostgresCheckpoint } from './postgres.checkpoint';
import { Queryable } from './queryable';

export class PostgresCheckpoints implements Checkpoints {
  constructor(private readonly db: Queryable) {}

  named(name: string): Checkpoint {
    return new PostgresCheckpoint(this.db, name);
  }

  async progress(): Promise<Progress> {
    const { rows } = await this.db.query<{ head: string; positions: Record<string, number> }>(
      `SELECT (SELECT COALESCE(MAX(global_position), 0) FROM events) AS head,
              COALESCE((SELECT json_object_agg(subscription_name, position) FROM checkpoints), '{}') AS positions`,
    );
    const [{ head, positions }] = rows;
    return new Progress(Number(head), new Map(Object.entries(positions)));
  }
}
