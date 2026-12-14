import { LocalTime } from '@market-miam/common';

export type PauseView = { until?: string };

export interface Pause {
  holdsAt(time: LocalTime): boolean;
  viewAt(time: LocalTime): PauseView | undefined;
}

class NoPause implements Pause {
  holdsAt(): boolean {
    return false;
  }

  viewAt(): undefined {
    return undefined;
  }
}

class OpenEndedPause implements Pause {
  holdsAt(): boolean {
    return true;
  }

  viewAt(): PauseView {
    return {};
  }
}

class TimedPause implements Pause {
  constructor(private readonly _until: LocalTime) {}

  holdsAt(time: LocalTime): boolean {
    return this._until.isAfter(time);
  }

  viewAt(time: LocalTime): PauseView | undefined {
    return this.holdsAt(time) ? { until: this._until.value() } : undefined;
  }
}

export function pauseOf(view?: PauseView): Pause {
  if (!view) {
    return new NoPause();
  }
  return view.until === undefined ? new OpenEndedPause() : new TimedPause(new LocalTime(view.until));
}
