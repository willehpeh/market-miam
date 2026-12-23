import { Progress } from '../../domain/progress';
import { Checkpoints } from '../../ports/checkpoints';
import { Queryable } from './queryable';

export class PostgresCheckpoints implements Checkpoints {
  constructor(private readonly db: Queryable) {}

  async progress(): Promise<Progress> {
    const { rows } = await this.db.query<{ subscription_name: string; position: string; head: string }>(
      `SELECT subscription_name, position, (SELECT COALESCE(MAX(global_position), 0) FROM events) AS head
         FROM checkpoints`,
    );
    return new Progress(
      Number(rows[0]?.head ?? 0),
      new Map(rows.map((row) => [row.subscription_name, Number(row.position)])),
    );
  }
}
