export abstract class UnitOfWork {
  abstract transaction<T>(fn: () => Promise<T>): Promise<T>;

  static none(): UnitOfWork {
    return noOp;
  }
}

class NoOpUnitOfWork implements UnitOfWork {
  transaction<T>(fn: () => Promise<T>): Promise<T> {
    return fn();
  }
}

const noOp = new NoOpUnitOfWork();
