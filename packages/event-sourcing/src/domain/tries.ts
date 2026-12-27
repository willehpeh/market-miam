import { FailedEvents } from '../ports/failed-events';
import { Outages } from './outages';
import { StoredEvent } from './stored-event';

export abstract class Tries {
  abstract attempt(event: StoredEvent, handle: () => Promise<void>): Promise<void>;
  abstract areSpentOn(event: StoredEvent): boolean;
  abstract setAside(event: StoredEvent): Promise<void>;

  static unlimited(): Tries {
    return unlimited;
  }

  static upTo(limit: number, { failedEvents, outages }: { failedEvents: FailedEvents; outages: Outages }): Tries {
    return new CountedTries(limit, failedEvents, outages);
  }
}

class UnlimitedTries implements Tries {
  attempt(_: StoredEvent, handle: () => Promise<void>): Promise<void> {
    return handle();
  }

  areSpentOn(): boolean {
    return false;
  }

  setAside(): Promise<void> {
    return Promise.resolve();
  }
}

const unlimited = new UnlimitedTries();

class CountedTries implements Tries {
  private failing = 0;
  private made = 0;

  constructor(
    private readonly limit: number,
    private readonly failedEvents: FailedEvents,
    private readonly outages: Outages,
  ) {}

  async attempt(event: StoredEvent, handle: () => Promise<void>): Promise<void> {
    try {
      await handle();
    } catch (error) {
      if (!this.outages.include(error)) {
        this.count(event);
      }
      throw error;
    }
  }

  private count(event: StoredEvent): void {
    this.made = this.failing === event.globalPosition ? this.made + 1 : 1;
    this.failing = event.globalPosition;
  }

  areSpentOn(event: StoredEvent): boolean {
    return this.failing === event.globalPosition && this.made >= this.limit;
  }

  setAside(event: StoredEvent): Promise<void> {
    return this.failedEvents.add(event.globalPosition);
  }
}
