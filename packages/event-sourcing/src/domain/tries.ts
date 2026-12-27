import { Clock } from '@market-miam/common';
import { FailedEvents } from '../ports/failed-events';
import { FailureCause } from './failed-event';
import { Outages } from './outages';
import { StoredEvent } from './stored-event';

interface Collaborators {
  processor: string;
  failedEvents: FailedEvents;
  outages: Outages;
  clock: Clock;
}

export abstract class Tries {
  abstract attempt(event: StoredEvent, handle: () => Promise<void>): Promise<void>;
  abstract areSpentOn(event: StoredEvent): boolean;
  abstract setAside(event: StoredEvent): Promise<void>;

  static unlimited(): Tries {
    return unlimited;
  }

  static upTo(limit: number, collaborators: Collaborators): Tries {
    return new CountedTries(limit, collaborators);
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
  private cause: FailureCause = { type: 'unknown' };

  constructor(
    private readonly limit: number,
    private readonly the: Collaborators,
  ) {}

  async attempt(event: StoredEvent, handle: () => Promise<void>): Promise<void> {
    try {
      await handle();
    } catch (error) {
      if (!this.the.outages.include(error)) {
        this.count(event, error);
      }
      throw error;
    }
  }

  areSpentOn(event: StoredEvent): boolean {
    return this.failing === event.globalPosition && this.made >= this.limit;
  }

  setAside(event: StoredEvent): Promise<void> {
    return this.the.failedEvents.add({
      processor: this.the.processor,
      position: event.globalPosition,
      tries: this.made,
      setAsideAt: this.the.clock.now().value(),
      error: this.cause,
    });
  }

  private count(event: StoredEvent, error: unknown): void {
    this.made = this.failing === event.globalPosition ? this.made + 1 : 1;
    this.failing = event.globalPosition;
    const { name, code } = Object(error) as { name?: string; code?: string };
    this.cause = { type: name ?? 'unknown', code };
  }
}
