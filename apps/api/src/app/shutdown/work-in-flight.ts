import { BeforeApplicationShutdown, Injectable, Logger, Optional } from '@nestjs/common';

const GIVE_UP_AFTER_MS = 25_000;

@Injectable()
export class WorkInFlight implements BeforeApplicationShutdown {
  private readonly running = new Map<Promise<unknown>, string>();

  constructor(@Optional() private readonly logger: Logger = new Logger(WorkInFlight.name)) {}

  track<T>(name: string, work: Promise<T>): Promise<T> {
    this.running.set(work, name);
    return work.finally(() => this.running.delete(work));
  }

  async beforeApplicationShutdown(): Promise<void> {
    let limit: NodeJS.Timeout | undefined;
    const limitReached = new Promise<void>((resolve) => (limit = setTimeout(resolve, GIVE_UP_AFTER_MS)));
    await Promise.race([Promise.allSettled(this.running.keys()), limitReached]);
    clearTimeout(limit);
    if (this.running.size > 0) {
      this.logger.warn(`Stopping with work still running: ${[...this.running.values()].join(', ')}`);
    }
  }
}
