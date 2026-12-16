import { Injectable } from '@nestjs/common';
import { ConcurrencyError } from '@market-miam/event-sourcing';

@Injectable()
export class ConflictRetries {
  private readonly attempts = 5;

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
