import { OperatorAlarm } from './operator-alarm';

export abstract class OperatorAlarmsStore {
  abstract add(alarm: OperatorAlarm): Promise<void>;
  abstract clear(): Promise<void>;
}
