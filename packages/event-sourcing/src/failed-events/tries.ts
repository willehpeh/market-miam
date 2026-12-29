import { Clock } from '@market-miam/common';
import { FailedEvent } from './failed-event';
import { FailureCause } from './failure-cause';
import { Outages } from './outages';
import { StoredEvent } from '../event-store/stored-event';

export type SpentTries = Omit<FailedEvent, 'processor'>;

interface Collaborators {
  outages: Outages;
  clock: Clock;
}

export class Tries {
  private readonly outages: Outages;
  private readonly clock: Clock;
  private failingPosition = 0;
  private made = 0;

  static upTo(limit: number, collaborators: Collaborators): Tries {
    return new Tries(limit, collaborators);
  }

  private constructor(
    private readonly limit: number,
    { outages, clock }: Collaborators,
  ) {
    this.outages = outages;
    this.clock = clock;
  }

  spentBy(event: StoredEvent, failure: unknown): SpentTries | undefined {
    if (this.outages.include(failure)) {
      return undefined;
    }
    this.made = this.failingPosition === event.globalPosition ? this.made + 1 : 1;
    this.failingPosition = event.globalPosition;
    return this.made < this.limit ? undefined : this.setAside(event, FailureCause.of(failure));
  }

  private setAside(event: StoredEvent, { type, code }: FailureCause): SpentTries {
    return {
      position: event.globalPosition,
      tries: this.made,
      setAsideAt: this.clock.now().value(),
      error: { type, code },
    };
  }
}
