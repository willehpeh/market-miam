import { Signal } from '@angular/core';
import { MarketScheduleView, NewSchedule } from './market-schedules';
import { Feed } from '../core/feeds';

export abstract class MarketScheduleFacade implements Feed {
  abstract readonly schedules: Signal<MarketScheduleView[]>;
  abstract readonly loading: Signal<boolean>;
  abstract readonly failed: Signal<boolean>;

  abstract load(): void;
  abstract registerSchedule(schedule: NewSchedule): void;
  abstract amendSchedule(scheduleId: string, schedule: NewSchedule): void;
}
