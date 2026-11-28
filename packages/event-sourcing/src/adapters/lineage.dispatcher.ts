import { Lineage } from '../ports/lineage';
import { LineageIds } from '../domain/lineage-ids';

export class LineageDispatcher {
  constructor(
    private readonly lineage: Lineage,
    private readonly generateId: () => string,
  ) {}

  dispatch<T>(inner: () => T): T {
    const rootId = this.generateId();
    return this.lineage.run(LineageIds.root(rootId), inner);
  }
}
