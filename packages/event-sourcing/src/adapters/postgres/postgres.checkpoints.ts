import { Progress } from '../../domain/progress';
import { Checkpoints } from '../../ports/checkpoints';
import { Queryable } from './queryable';

export class PostgresCheckpoints implements Checkpoints {
  constructor(private readonly db: Queryable) {}

  async progress(): Promise<Progress> {
    const { rows } = await this.db.query<{ head: string; subscription_name: string | null; position: string | null }>(
      `SELECT log.head, checkpoints.subscription_name, checkpoints.position
         FROM (SELECT COALESCE(MAX(global_position), 0) AS head FROM events) log
         LEFT JOIN checkpoints ON true`,
    );
    return new Progress(
      Number(rows[0].head),
      new Map(rows.flatMap((row) => (row.subscription_name === null ? [] : [[row.subscription_name, Number(row.position)]]))),
    );
  }
}
