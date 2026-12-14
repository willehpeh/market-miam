import { LocalTime } from '@market-miam/common';

export type PauseSeen = { until?: string };

export interface Pause {
  holdsAt(time: LocalTime): boolean;
  seenAt(time: LocalTime): PauseSeen | undefined;
}

export class NoPause implements Pause {
  holdsAt(): boolean {
    return false;
  }

  seenAt(): undefined {
    return undefined;
  }
}

export class OpenEndedPause implements Pause {
  holdsAt(): boolean {
    return true;
  }

  seenAt(): PauseSeen {
    return {};
  }
}

export class TimedPause implements Pause {
  constructor(private readonly _until: LocalTime) {}

  holdsAt(time: LocalTime): boolean {
    return this._until.isAfter(time);
  }

  seenAt(time: LocalTime): PauseSeen | undefined {
    return this.holdsAt(time) ? { until: this._until.value() } : undefined;
  }
}

export const pauseUntil = (until?: string): Pause =>
  until === undefined ? new OpenEndedPause() : new TimedPause(new LocalTime(until));
