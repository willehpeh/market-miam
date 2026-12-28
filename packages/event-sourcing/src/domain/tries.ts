import { Clock } from '@market-miam/common';
import { FailedEvent } from './failed-event';
import { FailureCause } from './failure-cause';
import { Outages } from './outages';
import { StoredEvent } from './stored-event';

interface Collaborators {
  processor: string;
  outages: Outages;
  clock: Clock;
}

export class Tries {
  private readonly processor: string;
  private readonly outages: Outages;
  private readonly clock: Clock;
  private failingPosition = 0;
  private made = 0;

  static upTo(limit: number, collaborators: Collaborators): Tries {
    return new Tries(limit, collaborators);
  }

  private constructor(
    private readonly limit: number,
    { processor, outages, clock }: Collaborators,
  ) {
    this.processor = processor;
    this.outages = outages;
    this.clock = clock;
  }

  spentBy(event: StoredEvent, failure: unknown): FailedEvent | undefined {
    if (this.outages.include(failure)) {
      return undefined;
    }
    this.made = this.failingPosition === event.globalPosition ? this.made + 1 : 1;
    this.failingPosition = event.globalPosition;
    return this.made < this.limit ? undefined : this.setAside(event, FailureCause.of(failure));
  }

  private setAside(event: StoredEvent, { type, code }: FailureCause): FailedEvent {
    return {
      processor: this.processor,
      position: event.globalPosition,
      tries: this.made,
      setAsideAt: this.clock.now().value(),
      error: { type, code },
    };
  }
}
