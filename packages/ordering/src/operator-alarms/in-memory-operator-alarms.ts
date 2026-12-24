import { OperatorAlarm } from './operator-alarm';
import { OperatorAlarms } from './operator-alarms';
import { OperatorAlarmsStore } from './operator-alarms.store';

export class InMemoryOperatorAlarms implements OperatorAlarms, OperatorAlarmsStore {
  private alarms: OperatorAlarm[] = [];

  async add(alarm: OperatorAlarm): Promise<void> {
    this.alarms.push(alarm);
  }

  async newestFirst(): Promise<OperatorAlarm[]> {
    return [...this.alarms].sort((a, b) => b.raisedAt.localeCompare(a.raisedAt));
  }

  async clear(): Promise<void> {
    this.alarms = [];
  }
}
