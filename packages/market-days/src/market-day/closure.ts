import { LocalTime } from '@market-miam/common';
import { OpeningHours } from '../calendar/schedule/opening-hours';
import { MarketDayEvent } from './events';

export class Closure {
  private constructor(private readonly _time?: LocalTime) {}

  static none(): Closure {
    return new Closure();
  }

  static at(time: LocalTime): Closure {
    return new Closure(time);
  }

  after(event: MarketDayEvent): Closure {
    switch (event.type) {
      case 'MarketDayClosed':
        return Closure.at(new LocalTime(event.payload.time));
      case 'MarketDayReopened':
        return Closure.none();
      case 'MarketDayMenuSet':
      case 'ItemMarkedAsSoldOut':
      case 'ItemMarkedAsAvailable':
      case 'VariantMarkedAsSoldOut':
      case 'VariantMarkedAsAvailable':
      case 'MarketDayBilanRecorded':
        return this;
    }
  }

  isShut(): boolean {
    return !!this._time;
  }

  calledOff(hours: OpeningHours): boolean {
    return !!this._time && hours.opening().isAfter(this._time);
  }
}
