import { UnitOfWork } from '../../ports/unit-of-work';

export class InMemoryUnitOfWork implements UnitOfWork {
  private open = 0;
  private opened = 0;

  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    this.open += 1;
    this.opened += 1;
    try {
      return await fn();
    } finally {
      this.open -= 1;
    }
  }

  isOpen(): boolean {
    return this.open > 0;
  }

  transactionsOpened(): number {
    return this.opened;
  }
}
