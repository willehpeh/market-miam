import { LocalTime } from '@market-miam/common';
import { InvalidScheduleError } from '../errors/';

type OpeningHoursDetails = { startTime?: string; endTime?: string };

export interface OpeningHours {
  opening(): LocalTime;
  closing(): LocalTime;
  value(): OpeningHoursDetails;
}

export class NoHours implements OpeningHours {
  opening(): LocalTime {
    return LocalTime.startOfDay();
  }

  closing(): LocalTime {
    return LocalTime.endOfDay();
  }

  value(): OpeningHoursDetails {
    return {};
  }
}

export class OpensAt implements OpeningHours {
  constructor(private readonly _start: LocalTime) {}

  opening(): LocalTime {
    return this._start;
  }

  closing(): LocalTime {
    return LocalTime.endOfDay();
  }

  value(): OpeningHoursDetails {
    return { startTime: this._start.value() };
  }
}

export class OpenBetween implements OpeningHours {
  constructor(private readonly _start: LocalTime, private readonly _end: LocalTime) {
    if (!_end.isAfter(_start)) {
      throw new InvalidScheduleError('End time must be after start time');
    }
  }

  opening(): LocalTime {
    return this._start;
  }

  closing(): LocalTime {
    return this._end;
  }

  value(): OpeningHoursDetails {
    return { startTime: this._start.value(), endTime: this._end.value() };
  }
}

export const OpeningHours = {
  from(details: OpeningHoursDetails): OpeningHours {
    if (details.endTime && !details.startTime) {
      throw new InvalidScheduleError('Start time is required when an end time is given');
    }
    if (!details.startTime) {
      return new NoHours();
    }
    if (!details.endTime) {
      return new OpensAt(new LocalTime(details.startTime));
    }
    return new OpenBetween(new LocalTime(details.startTime), new LocalTime(details.endTime));
  },
};
