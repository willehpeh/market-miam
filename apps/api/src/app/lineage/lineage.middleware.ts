import { randomUUID } from 'node:crypto';
import { Injectable, NestMiddleware } from '@nestjs/common';
import { CurrentLineage } from '@market-miam/event-sourcing';

@Injectable()
export class LineageMiddleware implements NestMiddleware {
  constructor(private readonly lineage: CurrentLineage) {}

  use(_req: unknown, _res: unknown, next: () => void): void {
    this.lineage.runFromRoot(randomUUID(), next);
  }
}
