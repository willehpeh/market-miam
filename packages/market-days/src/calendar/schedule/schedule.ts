import { ScheduleId } from './schedule-id';
import { Recurrence, RecurrenceDetails, RecurrenceSnapshot } from './recurrence';

export type ScheduleDetails = RecurrenceDetails & {
  scheduleId: string;
};

type ScheduleSnapshot = RecurrenceSnapshot & {
  scheduleId: string;
};

export class Schedule {
  static from(details: ScheduleDetails): Schedule {
    return new Schedule(new ScheduleId(details.scheduleId), Recurrence.from(details));
  }

  constructor(private readonly _id: ScheduleId, private readonly _recurrence: Recurrence) {
  }

  value(): ScheduleSnapshot {
    return {
      scheduleId: this._id.value(),
      ...this._recurrence.value()
    };
  }

  id(): ScheduleId {
    return this._id;
  }
}
