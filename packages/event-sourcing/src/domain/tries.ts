import { Clock } from '@market-miam/common';
import { FailedEvents } from '../ports/failed-events';
import { FailureCause } from './failure-cause';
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
  private readonly processor: string;
  private readonly failedEvents: FailedEvents;
  private readonly outages: Outages;
  private readonly clock: Clock;
  private failingPosition = 0;
  private made = 0;
  private cause = FailureCause.unknown();

  constructor(
    private readonly limit: number,
    { processor, failedEvents, outages, clock }: Collaborators,
  ) {
    this.processor = processor;
    this.failedEvents = failedEvents;
    this.outages = outages;
    this.clock = clock;
  }

  async attempt(event: StoredEvent, handle: () => Promise<void>): Promise<void> {
    try {
      await handle();
    } catch (failure) {
      if (!this.outages.include(failure)) {
        this.count(event, failure);
      }
      throw failure;
    }
  }

  areSpentOn(event: StoredEvent): boolean {
    return this.failingPosition === event.globalPosition && this.made >= this.limit;
  }

  setAside(event: StoredEvent): Promise<void> {
    return this.failedEvents.add({
      processor: this.processor,
      position: event.globalPosition,
      tries: this.made,
      setAsideAt: this.clock.now().value(),
      error: { type: this.cause.type, code: this.cause.code },
    });
  }

  private count(event: StoredEvent, failure: unknown): void {
    this.made = this.failingPosition === event.globalPosition ? this.made + 1 : 1;
    this.failingPosition = event.globalPosition;
    this.cause = FailureCause.of(failure);
  }
}
