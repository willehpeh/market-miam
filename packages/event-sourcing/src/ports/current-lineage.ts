import { AsyncLocalStorage } from 'node:async_hooks';
import { LineageIds } from '../domain/lineage-ids';

export class CurrentLineage {
  private readonly storage = new AsyncLocalStorage<LineageIds>();

  run<T>(ids: LineageIds, fn: () => T): T {
    return this.storage.run(ids, fn);
  }

  runFromRoot<T>(rootId: string, fn: () => T): T {
    return this.run(LineageIds.root(rootId), fn);
  }

  runForOperator<T>(operatorId: string, fn: () => T): T {
    return this.run(this.current().forOperator(operatorId), fn);
  }

  current(): LineageIds {
    return this.storage.getStore() ?? LineageIds.none();
  }
}
