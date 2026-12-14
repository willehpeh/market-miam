import { LocalTime } from '@market-miam/common';

export interface Pause {
  holdsAt(time: LocalTime): boolean;
}

export class NoPause implements Pause {
  holdsAt(): boolean {
    return false;
  }
}

export class OpenEndedPause implements Pause {
  holdsAt(): boolean {
    return true;
  }
}

export class TimedPause implements Pause {
  constructor(private readonly _until: LocalTime) {}

  holdsAt(time: LocalTime): boolean {
    return this._until.isAfter(time);
  }
}
