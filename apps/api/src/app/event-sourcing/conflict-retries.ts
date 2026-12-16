import { ConcurrencyError } from '@market-miam/event-sourcing';

export class ConflictRetries {
  constructor(private readonly attempts: number) {}

  async run(work: () => Promise<void>): Promise<void> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await work();
      } catch (error) {
        if (!(error instanceof ConcurrencyError) || attempt === this.attempts) {
          throw error;
        }
      }
    }
  }
}
